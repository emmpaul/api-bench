# Rapport

La même API dans sept frameworks, sur une même base SQL Server de 6 millions de ventes. Campagne longue du 19 décembre 2026 : trois passages, ordre des apps changé à chaque passage. Tous les tableaux complets sont dans [`TABLES.md`](TABLES.md), les mesures dans [`runs.json`](runs.json).

**À lire avant les chiffres.** k6, l'app et SQL Server partagent la même machine, un Mac à 12 cœurs ARM. L'image SQL Server est faite pour amd64, donc émulée. Les chiffres comparent des options entre elles et ne prédisent pas une production.

Chaque app a deux processeurs, 1 Go de mémoire et 20 connexions SQL au total. Un palier tient si le p95 des lectures reste sous 500 ms, avec moins de 1 % d'erreurs et moins de 5 % de requêtes abandonnées par k6. Pour l'achat, le seuil est un p95 de 1,5 s.

## Réponses courtes

1. **Les vues ordinaires ne tiennent pas.** Les sept apps cassent dès 20 requêtes par seconde, à cause du tri par prix. Sans ce tri, elles tiennent 200 req/s.
2. **La variante C règle le catalogue.** Les sept apps tiennent 800 req/s, avec des prix vieux d'une minute environ au plus. Des index ordinaires (B) suffisent pour les codes, pas pour le tri par prix. Le cache du framework (D) ne règle rien.
3. **La source des vues se change sans toucher aux API.** Les sept apps passent la conformité sur un autre système, sans modification.
4. **`hold` est préférable à `lock`.** Avec `lock`, la caisse attend jusqu'à 5 s, et chaque arrêt brutal a laissé de 2 à 7 encaissements sans commande. Avec `hold`, aucun.
5. **En charge normale, SQL Server prend de 21 à 30 % du temps de réponse.** Les sept apps ont alors des temps proches. L'écart entre frameworks se voit dans le processeur utilisé et à 1 600 req/s.
6. **SQL Server s'utilise depuis les sept frameworks.** Les frictions viennent surtout du pilote : connexions, types et chiffrement.

## 1. Les vues ordinaires tiennent-elles avec 6 millions de lignes ?

Non. La variante A pose les vues sur les vieilles tables, sans index ajouté.

### Catalogue

Temps de chaque lecture à 20 req/s, médiane de toutes les apps et de tous les passages :

| Lecture | A p50 | A p95 | B p50 | B p95 | C p50 | C p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| liste par nom | 83 ms | 195 ms | 23 ms | 47 ms | 15 ms | 22 ms |
| liste d'une catégorie | 43 ms | 120 ms | 6 ms | 15 ms | 13 ms | 19 ms |
| recherche | 94 ms | 201 ms | 29 ms | 56 ms | 28 ms | 45 ms |
| détail | 11 ms | 93 ms | 2,7 ms | 8,9 ms | 10 ms | 15 ms |
| **liste par prix** | **plus de 5 s** | **plus de 5 s** | 349 ms | 699 ms | 16 ms | 27 ms |

Le tri et le filtre par prix appellent `legacy.fn_price` pour chaque produit du catalogue. En SQL direct, un seul client attend 2,2 s par page ; seize clients attendent 6,5 s. SQL Server utilise alors tous ses processeurs (pic de 605 à 609 % sur 600 %), pendant que l'app reste sous 20 %. C'est lui qui sature.

À 20 req/s, C répond moins vite que B sur le détail et la liste d'une catégorie ; la cause n'a pas été cherchée. À 800 req/s, la médiane de C est de 2 à 12 ms selon l'app.

Le catalogue compte 10 000 produits. Sa lenteur vient de la fonction de prix, et les 6 millions de ventes n'y jouent aucun rôle.

Sans tri par prix, les sept apps tiennent 200 req/s avec A et cassent à 400, aux trois passages.

### Codes et réservations

`EnterCode` et `BookVoucher` cherchent un code dans les 6 millions de ventes. Mesure en SQL direct, sans API :

| Procédure | Clients | A p50 | A appels/s | B p50 | B appels/s |
| --- | ---: | ---: | ---: | ---: | ---: |
| entrée d'une carte | 1 | 111 ms | 8,8 | 6,2 ms | 98,6 |
| entrée d'une carte | 16 | 1 413 ms | 10,2 | 4,2 ms | 2 184,8 |
| code inconnu | 16 | 1 274 ms | 11,3 | moins de 4 ms | 4 180,3 |
| réservation d'un bon | 16 | 1 456 ms | 10,8 | 4,1 ms | 1 725,1 |

Sans index sur le code, SQL Server lit toute la table à chaque appel. Seize clients n'obtiennent pas plus de débit qu'un seul : environ 10 appels par seconde pour toute la base. Un index ordinaire suffit à régler ce cas.

### Parcours complet, par une API

Parcours à 50 visites par seconde avec ASP.NET Core seulement, trois passages par variante : navigation, entrée de code, achat et réservation.

| Variante | Lecture p95 | Entrée p95 | Achat p95 | Erreurs |
| --- | ---: | ---: | ---: | ---: |
| A | 15 s (délai de k6) | 7,9 s | 21,5 s | 46 % |
| B | 378 ms | 29 ms | 325 ms | 0 % |
| C | 21 ms | 20 ms | 320 ms | 0 % |

Avec A, le portail est inutilisable à cette charge. Aucune règle SQL n'a été violée pour autant. Avec B, la lecture p95 a dépassé 500 ms à un passage sur trois (674 ms).

## 2. Quelle variante règle le problème ?

| Variante | Source des vues | Dernier palier tenu aux trois passages | Rupture |
| --- | --- | --- | --- |
| A | vieilles tables | aucun | 20 req/s, les sept apps |
| B | mêmes vues, index ordinaires | 20 req/s pour quatre apps | 20 ou 100 req/s selon le passage |
| C | tables de lecture, remplies chaque minute | 800 req/s au moins, les sept apps | 1 600 req/s pour trois apps |
| D | A et le cache du framework (60 s) | aucun | 20 req/s, les sept apps |

Avec B, une seule mesure sur 21 a tenu 100 req/s (AdonisJS, premier passage). Sans tri par prix, B tient 400 req/s et casse à 800. Un passage d'ASP.NET Core a cassé dès 20 req/s dans cette configuration ; la cause n'est pas connue.

Le cache de D n'aide que les lectures qui se répètent. Les filtres de prix varient à chaque visite, et chaque lecture absente du cache coûte plus de 5 s.

**Fraîcheur de C.** Un prix changé dans l'ancien système a été visible après 34 s, un nouveau code après 35 s (une seule mesure). La tâche passe chaque minute et dure environ 5,5 s : l'attente maximale est donc d'un peu plus d'une minute. Le catalogue peut montrer un ancien prix pendant ce temps.

**Coût de C.**

| Élément | Mesure |
| --- | --- |
| recalcul des produits, chaque minute | 5,5 s de durée, 5,6 s de processeur |
| nouveaux codes, chaque minute | 6 ms |
| premier remplissage des codes | 7,3 s de durée, 17 s de processeur |
| espace des tables de lecture | 280 Mo |
| espace des index de B, pour comparer | 219 Mo |

C n'ajoute rien aux vieilles tables, alors que B y crée des index. C demande en échange une tâche planifiée à surveiller : si elle s'arrête, le catalogue vieillit sans erreur visible.

## 3. Peut-on remplacer l'ancien système sans toucher aux API ?

Oui, pour ce qui passe par les vues. La variante `next` remplace les tables lues par un autre modèle : textes en rangées par langue, prix déjà calculé, autres identifiants, codes dans un index à part. Seules les vues changent ; ni le code ni la configuration des apps ne bougent.

Les sept apps passent la conformité sur `next` : 85 tests réussis, aucun raté, un sauté (il vise l'autre mode d'achat), et aucune règle SQL violée.

Deux limites. Les soldes, les ventes et les commandes restent dans les vieilles tables, parce que les procédures y écrivent : les remplacer demanderait de réécrire ces procédures. Et `next` n'a pas été mesuré sous charge.

## 4. `hold` ou `lock` ?

`hold` réserve le montant, encaisse hors transaction, puis confirme. Une tâche de fond reprend les commandes restées ouvertes. `lock` garde une transaction ouverte pendant le paiement.

Étendue des médianes des sept apps :

| Mesure | `hold` | `lock` |
| --- | ---: | ---: |
| Achat p50, 100 visites/s sur 20 cartes, avec la caisse externe | 313 à 314 ms | 313 à 317 ms |
| Achat p95, même test | 329 à 336 ms | 762 à 900 ms |
| Caisse p95 | 4 ms | 314 à 418 ms |
| Caisse, attente la plus longue | 18 à 30 ms | 3,1 à 4,8 s |
| Débits abandonnés par la caisse après 5 s, total des 21 essais | 0 | 4 |
| Attente de verrou cumulée en 60 s | 0 à 0,2 s | 314 à 365 s |
| 50 achats simultanés sur une carte, le plus lent | 0,5 à 1,4 s | 11,7 à 17,4 s |
| Interblocages | 0 | 0 |
| Encaissements sans commande après un arrêt brutal, 21 essais | 0 | 89, de 2 à 7 par essai |

**Débit.** Le test de la caisse envoie un nombre fixe de visites, et les deux modes l'ont suivi. La différence apparaît sur une même carte : avec `lock`, les achats passent un par un, paiement compris.

**Attentes.** Dans les deux modes, l'achat p95 de ce test reste sous 1,5 s. Avec `lock`, c'est la caisse qui attend : elle partage les cartes avec l'API et patiente pendant le paiement d'un autre. Les quatre abandons se sont produits avec AdonisJS et Django, deux chacun, en un seul passage sur trois. C'est trop peu pour y voir un défaut de ces apps.

**Arrêt brutal.** Avec `lock`, la transaction est annulée alors que le paiement est déjà fait. L'argent est pris, la commande n'existe pas, et rien ne le signale. Avec `hold`, la commande ouverte est écrite avant le paiement, et la tâche de fond la règle après le redémarrage. La commande la plus lente a pris de 18 à 20 s, parce que la reprise attend 15 s avant de toucher une commande.

**Ce que `hold` ne règle pas.** Dans Django, Rails et Laravel, un paiement lent occupe un thread ou un processus, même sans transaction. Avec 30 paiements qui dépassent leur délai, `/ping` répond en 5,6 s avec Django, 2,8 s avec Laravel et environ 2 s avec Rails. Ces trois valeurs viennent des essais de chaque app, hors campagne.

## 5. Quelle part vient du framework, et quelle part de SQL Server ?

### En charge normale

Parcours à 50 visites par seconde, variante C, mode `hold` :

| App | Lecture p50 | Lecture p95 | Achat p95 | HTTP moyen | SQL moyen par requête | Part SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ASP.NET Core | 4,5 ms | 21 ms | 320 ms | 9,2 ms | 2,8 ms | 30 % |
| ABP | 5,2 ms | 19 ms | 323 ms | 10 ms | 2,4 ms | 24 % |
| NestJS | 5,0 ms | 20 ms | 324 ms | 9,9 ms | 2,5 ms | 26 % |
| AdonisJS | 5,1 ms | 19 ms | 328 ms | 9,7 ms | 2,5 ms | 26 % |
| Django | 5,9 ms | 19 ms | 323 ms | 10 ms | 2,2 ms | 22 % |
| Rails | 5,3 ms | 20 ms | 326 ms | 10 ms | 2,5 ms | 25 % |
| Laravel | 5,8 ms | 18 ms | 326 ms | 10 ms | 2,2 ms | 21 % |

Le reste contient le framework, mais aussi le pilote, le réseau, l'attente d'une connexion et les 300 ms du paiement simulé. Il ne mesure donc pas le framework seul.

### Coût en processeur

Dans le test de la caisse en mode `hold`, les sept apps reçoivent la même charge, environ 150 requêtes HTTP par seconde. 100 % = un processeur.

| App | Processeur moyen | Mémoire max | Démarrage | Processus |
| --- | ---: | ---: | ---: | --- |
| ASP.NET Core | 14 % | 168 Mo | 0,6 s | 1 processus |
| Rails | 15 % | 268 Mo | 1,0 s | Puma, 2 × 10 threads |
| NestJS | 21 % | 265 Mo | 1,0 s | 2 workers Node |
| AdonisJS | 21 % | 258 Mo | 0,8 s | 2 workers Node |
| ABP | 25 % | 210 Mo | 0,9 s | 1 processus |
| Django | 26 % | 147 Mo | 0,8 s | Gunicorn, 2 × 9 threads |
| Laravel | 32 % | 163 Mo | 1,6 s | nginx et 19 processus PHP-FPM |

À cette charge, aucune app n'approche de ses deux processeurs.

### À 1 600 req/s sur le catalogue

Variante C, trois passages :

| App | p50 | p95 | Palier | Pic de processeur de l'app, sur 200 % |
| --- | ---: | ---: | --- | ---: |
| ASP.NET Core | 3,6 ms | 22 ms | tient (3/3) | 96 % |
| NestJS | 6,3 ms | 30 ms | tient (3/3) | 121 % |
| AdonisJS | 8,9 ms | 44 ms | tient (3/3) | 148 % |
| Rails | 55 ms | 332 ms | tient (3/3) | 160 % |
| ABP | 360 ms | 611 ms | rupture (0/3) | 189 % |
| Laravel | 547 ms | 578 ms | rupture (0/3) | 206 % |
| Django | 460 ms | 634 ms | rupture (0/3) | 191 % |

ABP, Django et Laravel ont épuisé leurs deux processeurs. SQL Server n'était pas saturé : son pic est de 305 à 359 % sur 600 % avec ces trois apps. Ici, la limite vient donc de l'app. Pour les quatre autres, le point de rupture n'a pas été trouvé, car 1 600 req/s est le dernier palier.

Une requête du catalogue passe en moyenne 2 ms dans SQL Server, quelle que soit l'app. La part SQL du test complet ne se compare pas d'une app à l'autre : les apps en rupture ajoutent de l'attente au total.

### `/ping`, sans base

| App | Dernier palier tenu | Reçu par seconde au palier de 24 000 | Pic de processeur de l'app |
| --- | ---: | ---: | ---: |
| ASP.NET Core | 24 000 | 23 973 | 119 % |
| NestJS | 24 000 | 23 984 | 91 % |
| AdonisJS | 24 000 | 23 991 | 68 % |
| Rails | 16 000 | 19 035 | 216 % |
| ABP | 16 000 | 16 887 | 203 % |
| Django | 8 000 | 13 111 | 217 % |
| Laravel | 1 000 | 2 615 | 216 % |

ASP.NET Core, NestJS et AdonisJS ne peuvent pas être classés entre eux. Aucun n'a cassé, et k6 utilise de 293 à 324 % de processeur, bien plus que l'app. NestJS a aussi manqué le palier de 8 000 lors d'un passage, puis tenu les suivants. Les quatre autres ont atteint la limite de leurs deux processeurs.

Ce test exagère les écarts. Laravel reçoit neuf fois moins de `/ping` qu'ASP.NET Core, mais les deux apps ont des lectures à 1,3 ms près en charge normale.

## 6. Quelle friction avec SQL Server dans chaque framework ?

| App | Pilote | Ce que le framework règle seul | Ce qu'il a fallu régler |
| --- | --- | --- | --- |
| ASP.NET Core | `Microsoft.Data.SqlClient`, par EF Core | types exacts, réserve de connexions, échappement des recherches | un `EXEC` ne se compose pas en LINQ ; une lecture annulée par le client remonte comme une panne SQL |
| ABP | le même, par EF Core | comme ASP.NET Core | la transaction ouverte d'office à chaque écriture : 4 tests ratés, trois routes à exclure |
| NestJS | `mssql` (tedious), par TypeORM | transactions, réserve de connexions | `decimal` rendu en flottant ; dates lues en heure locale ; un `SELECT 1` avant chaque requête |
| AdonisJS | `tedious`, par Lucid et Knex | transactions, réserve de connexions, dates en UTC | `decimal` rendu en flottant ; nombre à virgule envoyé en `float` ; échappement de `%`, `_` et `[` |
| Django | `mssql-python`, par `mssql-django` | types exacts, échappement, vues à clé composée | deux appels SQL par requête paramétrée ; une connexion par thread ; bibliothèques ODBC à installer, même sans `pyodbc` |
| Rails | `tiny_tds` (FreeTDS) | types exacts, connexion rendue entre deux requêtes | connexion en clair par défaut ; délai de 5 s trop court en mode `lock` ; `[` non échappé |
| Laravel | `pdo_sqlsrv`, ODBC Driver 18 | `decimal` en chaîne exacte | connexions persistantes refusées ; écriture renvoyée après une coupure ; pilote à compiler dans l'image |

Quatre de ces frictions peuvent causer un défaut en production sans message d'erreur :

- **Rails se connecte en clair** tant que FreeTDS n'est pas configuré. Le chiffrement des sept apps a été vérifié côté serveur avant la campagne.
- **Laravel renvoie une requête après une connexion perdue**, même si c'est une écriture. L'app bloque ce renvoi pour les procédures qui écrivent.
- **ABP ouvre une transaction par action.** En mode `hold`, elle restait ouverte pendant le paiement.
- **NestJS et AdonisJS reçoivent les `decimal` en flottant.** Les apps les convertissent à la sortie du pilote, sans perte pour les colonnes de cette base. Au-delà de 15 chiffres, la valeur ne serait plus exacte.

Deux réglages ont changé le débit. La réserve de connexions d'unixODBC fait passer Laravel d'environ 450 à 960 req/s. Retirer le `SELECT 1` de NestJS ramène une requête en série de 0,98 à 0,41 ms. Ces chiffres viennent des essais de chaque app.

Le détail est dans le `NOTES.md` de chaque app.

## Un défaut trouvé dans la base

Deux envois simultanés du panier d'une même session finissaient parfois en interblocage dans `SaveCart`, quelle que soit l'app. La procédure verrouille maintenant la rangée de la session. Un test de `database/tests/` couvre ce cas. Aucun interblocage n'est apparu pendant la campagne.

## Limites et points non mesurés

- **Une seule machine.** k6 tourne sur les mêmes cœurs que la machine virtuelle de Docker. Les pics de processeur sont des échantillons, environ un par seconde.
- **Sept réglages, un par framework.** Chaque app suit l'usage de son framework : nombre de processus, réserve de connexions, cache. Les chiffres comparent ces réglages autant que les frameworks.
- **Caches différents en D.** Celui de Laravel est commun à tous ses processus. Ceux de NestJS, AdonisJS, Django et Rails sont propres à chaque worker.
- **Fraîcheur et SQL direct : un seul passage.** Seuls les tests HTTP ont trois passages.
- **Caisse et arrêt brutal : variante C seulement.** Le parcours sur A et B n'a été mesuré qu'avec ASP.NET Core, juste après la campagne.
- **Au-delà de 1 600 req/s** sur le catalogue et de 24 000 req/s sur `/ping` : non mesuré.
- **Non essayés :** Octane pour Laravel, Python sans GIL, Express à la place de l'adaptateur Node de NestJS, un redémarrage de SQL Server pendant la charge, la variante `next` sous charge.

## Refaire les mesures

Les commandes sont dans le [`README.md`](../README.md). La campagne longue a duré 5 h 48, et `node scripts/tables.mjs` régénère les tableaux.
