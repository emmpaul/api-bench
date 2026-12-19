# Laravel : notes

Laravel 13.48.0, PHP 8.5.14 (PHP-FPM derrière nginx 1.26.3), `pdo_sqlsrv` 5.13.3, ODBC Driver 18, APCu 5.1.28. Comportements relevés sur la base du dépôt, conteneur linux/arm64 de deux processeurs.

## Accès à la base

- **Pilote** : `pdo_sqlsrv`, compilé par PECL dans l'image ; il fonctionne sur arm64. Connexion chiffrée, certificat non vérifié. Chiffrement confirmé côté serveur : `encrypt_option = TRUE` pour toutes les connexions.
- **Vues** : trois modèles Eloquent en lecture, avec `#[Table('app.product')]`.
- **Procédures** : `EXEC app.X @p = ?`, dans `CoreProcedures`. Paramètres toujours liés. `read()` peut être renvoyé après une coupure, `write()` jamais.
- **Pagination** : `paginate()`. Il compte, puis lit la page, même après la fin de la liste.
- **Échappement** : `%`, `_` et `[` sont échappés par l'app dans la recherche, Eloquent ne le fait pas.

### Allers-retours SQL

Par défaut, le pilote envoie deux appels par requête paramétrée : `sp_prepexec`, puis `sp_unprepare`. Avec `PDO::SQLSRV_ATTR_DIRECT_QUERY`, il n'en envoie qu'un, `sp_executesql`. Relevé côté serveur, `GetBalance` compris :

| Route | Appels |
| --- | --- |
| liste | 3, même après la fin |
| détail | 2 |
| panier | 4 (3 s'il est vide) |
| achat, hold et lock | 4 |
| commande | 2 |
| réservation | 2 |
| session, catégories | 1 |
| `/ping` | 0 |

En mode lock, l'ouverture et la validation de la transaction s'ajoutent. Elles n'apparaissent pas dans ce relevé, qui ne suit que les appels de procédure et les lots.

### Types envoyés

| PHP | SQL |
| --- | --- |
| chaîne | `nvarchar(4000)` |
| entier | `int` |
| `null` | `varchar(max)` |

- Les codes, les jetons et `lang` partent donc en `nvarchar(4000)`. Les prix des filtres aussi : ils restent du texte, sans passer par un flottant.
- **Effet sur le plan** : aucun relevé. Avec ces types ou avec ceux des colonnes (`nchar(2)`, `decimal(12,2)`, `nvarchar(52)`), mêmes opérateurs et même coût estimé, variantes A, B, C et `next`, pour un détail, une liste filtrée par prix et un compte avec recherche.
- `TOP`, `OFFSET` et `FETCH` sont écrits en clair dans la requête : chaque page a son propre plan.

### Types rendus

| SQL | PHP |
| --- | --- |
| `int` | `int`, avec `SQLSRV_ATTR_FETCHES_NUMERIC_TYPE` ; sinon une chaîne |
| `bigint` | chaîne |
| `decimal` | chaîne exacte : `123456789012345.67` revient tel quel |
| `datetime2` | chaîne sans fuseau |
| `date` | chaîne `AAAA-MM-JJ` |

Sans `SQLSRV_ATTR_FORMAT_DECIMALS`, `0.40` revient `.40`. Les calculs passent par `BcMath\Number`, arrondi `HalfAwayFromZero`.

### Transactions et connexion perdue

- Vérifié pendant trois paiements simultanés : aucune transaction ni aucun verrou en mode hold, une transaction par achat en mode lock.
- Mode lock : `DB::transaction` avec une seule tentative. Avec plus d'une, Laravel relance toute la fonction après un interblocage, donc aussi l'encaissement.
- Hors transaction, Laravel se reconnecte et **renvoie la requête** quand il reconnaît une connexion perdue. `CoreConnection::selectWithoutReplay` l'interdit pour les procédures qui écrivent.
- Laravel ne reconnaît pas tous les messages de ce pilote. `TCP Provider: Error code 0x2746` et `Connection may have been terminated by the server` manquent à sa liste. `DriverConnectionLoss` les ajoute.
- Essai : connexions coupées deux fois pendant 800 lectures. 38 réponses `500` sans cet ajout, aucune avec.
- Essai : connexion coupée pendant `HoldOrder`. L'achat répond `500`, la procédure n'est appelée qu'une fois, et la même clé passe ensuite. En remplaçant `write()` par `read()`, l'achat est renvoyé et répond `201` : la protection sert bien.

## Processus et connexions

- nginx (2 workers), PHP-FPM en `pm = static` et la boucle de reprise tournent dans un conteneur, sous supervisord. OPcache sans vérification des dates, routes en cache à la construction, configuration en cache au démarrage.
- Un processus FPM prend une requête et la garde jusqu'à la réponse, avec une connexion au plus. Le plafond se règle donc par le nombre de processus : `CORE_DB_POOL − 1` en mode hold, une connexion étant réservée à la reprise ; `CORE_DB_POOL` en mode lock.
- Vérifié avec 200 requêtes simultanées, trois fois par mode : 20 connexions au plus, uniquement des `200`.

**Ce que ce modèle coûte.** Un paiement lent occupe un processus et sa connexion, même en mode hold, sans transaction ouverte. Dix-neuf paiements lents occupent toute l'app, `/ping` compris. Mesuré avec 30 achats simultanés dont le paiement dépasse son délai : `/ping` répond en 2,8 s en hold et 2,7 s en lock.

### Réutiliser la connexion

PHP ferme tout à la fin d'une requête. `PDO::ATTR_PERSISTENT` est refusé :

```
SQLSTATE[IMSSP]: An unsupported attribute was designated on the PDO object.
```

Il reste la réserve d'unixODBC, par processus : `Pooling=Yes` et `CPTimeout` dans `/etc/odbcinst.ini`. L'option `ConnectionPooling` de la chaîne de connexion n'a aucun effet sous Linux.

État d'une connexion reprise dans la réserve :

| Laissé par la requête précédente | Après reprise |
| --- | --- |
| transaction PDO ouverte | annulée |
| `BEGIN TRAN` écrit à la main | **toujours ouverte** |
| `SET TRANSACTION ISOLATION LEVEL`, `SET LOCK_TIMEOUT` | **conservés** |

L'app n'écrit ni `SET` ni `BEGIN TRAN`. Toutes ses connexions sont en `READ COMMITTED`, vérifié côté serveur.

### Mesures

Essai k6, 40 clients, 10 s, lectures seules (liste et détail), variante C, deux passages :

| Réglage | Requêtes/s | Médiane | p95 | Mémoire |
| --- | --- | --- | --- | --- |
| 4 processus | 738 et 680 | 49 et 53 ms | 78 et 89 ms | 99 Mo |
| 8 processus | 925 et 934 | 40 ms | 56 et 54 ms | 116 Mo |
| 12 processus | 939 et 968 | 40 et 39 ms | 54 et 51 ms | 131 Mo |
| 16 processus | 961 et 971 | 39 et 40 ms | 53 et 52 ms | 143 Mo |
| **19 processus** | 967 et 958 | 40 ms | 53 et 54 ms | 162 Mo |
| 19, sans réserve de connexions | 432 et 474 | 83 et 79 ms | 131 et 106 ms | 157 Mo |
| 19, JIT activé | 962 et 984 | 39 ms | 55 et 52 ms | 164 Mo |

- Le débit plafonne dès 12 processus : les deux processeurs sont alors la limite probable. 19 est retenu, parce que le débit est le même et qu'il faut plus de paiements lents pour tout bloquer.
- La réserve de connexions double le débit.
- Le JIT n'apporte pas de gain net : il reste désactivé.
- Octane : non mesuré.

Image de 599 Mo.

## Reprise

- Une commande Artisan, `orders:recover`, boucle toutes les 5 s, en mode hold seulement. supervisord la relance si elle meurt.
- Le planificateur de Laravel a été écarté. `schedule:work` attend la minute suivante pour commencer et lance un nouveau processus chaque minute, donc parfois deux connexions à la fois.
- Connexion coupée pendant `ListOpenOrders` : un tour perdu, la boucle continue.

## Arrêt et pannes

- `docker stop` pendant un achat dont le paiement expire : l'achat répond `201`, puis le conteneur sort avec le code 0, après 3,6 s en hold et 4,6 s en lock. Au repos : 2 à 3 s.
- `docker kill`, puis `docker start` : prête en 1,3 s.
- Client qui raccroche pendant le paiement : l'achat va au bout dans les deux modes (`ignore_user_abort` et `fastcgi_ignore_client_abort`). La même clé rend ensuite la commande confirmée.
- Service de paiement arrêté : `202`, puis la reprise libère la commande une fois le service revenu.
- Arrêt brutal sous charge en mode lock : 3 encaissements sans commande. C'est le résultat attendu de cette stratégie. Aucun en mode hold.
- `request_terminate_timeout` n'est pas réglé : il tuerait un achat en mode lock qui attend une carte occupée. Sous Linux, `max_execution_time` ne compte pas l'attente de la base ni du paiement.

## Cache

APCu, en mémoire partagée. Contrairement à la plupart des autres apps, le cache est **commun à tous les processus** du conteneur. Vérifié : 100 requêtes simultanées sur un cache vide donnent 19 lectures SQL, une par processus, puis 200 requêtes n'en donnent aucune. Rien n'empêche donc plusieurs processus de calculer la même entrée en même temps. `Cache::remember` n'a pas été remplacé par un verrou.

## Fourni par défaut

- Routes, Form Requests, API Resources, client HTTP avec délais, pagination, cache, injection de dépendances.
- Formatage des dates et réponse `405`, à mettre ensuite à la forme du contrat.
- Doubles de test du client HTTP (`Http::fake`).

## Ajouté

- Actions (`app/Actions`), une par opération métier.
- Garde `portal-session` : lit le jeton et appelle `GetBalance`.
- `CoreConnection`, `CoreProcedures`, `DriverConnectionLoss`.
- `StrictValidator` et `JsonRequest`, voir plus bas.
- Erreurs JSON servies par nginx quand la requête n'atteint pas PHP.

## Frictions

- **`integer` accepte `"2"`** : il faut `integer:strict`.
- **Chaîne vide** : le validateur saute les règles ordinaires sur une valeur vide, donc `{"lines":""}` passerait. `StrictValidator` corrige ce point.
- **`TrimStrings` et `ConvertEmptyStringsToNull`** modifient les entrées avant validation : retirés.
- **Corps illisible** : `$request->json()` rend un tableau vide, sans erreur. `JsonRequest` décode lui-même le corps. La validation vient après la garde : mauvais jeton et corps illisible donnent bien `401`.
- **`bearerToken()` est tolérant** : il coupe à la virgule et trouve `Bearer` n'importe où. L'app lit l'en-tête avec une expression stricte.
- **`Route [login] not defined`** : sans en-tête `Accept` JSON, Laravel redirige un visiteur non authentifié vers une route `login`, d'où un `500`. Corrigé par `redirectGuestsTo(null)`.
- **Route `storage/{path}`** : la configuration par défaut du framework l'ajoute. `config/filesystems.php` la coupe.
- **`%ZZ` et `%00` dans un chemin** : nginx refuse avant PHP. Avec une page d'erreur vers un emplacement nommé, il répondait `500` (`empty URI in redirect to named location`). Les pages d'erreur pointent donc vers des chemins internes.
- **`createFromFormat`** lève une exception sur un octet nul : une expression régulière passe avant `date_format`.
- **MARS**, actif par défaut dans le pilote, est coupé. L'app n'en a pas besoin.
- **Messages d'erreur SQL** : Laravel y écrit les valeurs liées, donc le jeton du client. `mask_bindings_in_exception_messages` les masque.

## Retiré du modèle de départ

Sanctum, Vite, Blade, migrations, modèle `User`, files d'attente, sessions, courriel. Laravel Boost reste, en développement seulement.

`APP_KEY` est exigée par le framework, mais l'app ne chiffre rien avec. La valeur de `compose.yaml` est fixe, publique et sans usage réel.

## Lancer les tests

`vendor/bin/phpunit`, avec PHP 8.5 et `bcmath`. Ni base ni pilote requis. Les cas de prix viennent de `contract/pricing-cases.json`.

## Limites

- Tuer seulement le processus maître de nginx ou de PHP-FPM (`kill -9`) laisse ses enfants servir sans lui. supervisord ne peut alors pas le relancer (`Address already in use`). L'app répond toujours, mais il faut redémarrer le conteneur. Un worker ou la boucle de reprise tués seuls sont remplacés.
- En mode lock, des achats sur une même carte attendent leur tour, et nginx coupe après 120 s. Mesuré avec six paiements qui expirent : le dernier répond après 18,2 s. La coupure à 120 s n'a pas été essayée.
- Une URL de plus de 1000 paramètres est tronquée par PHP (`max_input_vars`), avec un avertissement dans le journal.
- `CLAUDE.md`, généré par Boost, annonce PHP 8.6, la version de l'hôte. Le conteneur est en 8.5.
