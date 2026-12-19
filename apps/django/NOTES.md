# Django : notes

Django 6.1.4, Django REST framework 3.18.3, `mssql-django` 2.0.0, `mssql-python` 1.20.0, Gunicorn 27.0.1, Python 3.14. Comportements relevés sur la base du dépôt, conteneur linux/arm64 de deux processeurs.

## Accès à la base

- **Pilote** : `mssql-python`, choisi par `python_driver` ; sans cette option, `mssql-django` prend `pyodbc`. La roue contient ODBC Driver 18. Connexion chiffrée, certificat non vérifié.
- **Vues** : trois modèles `managed = False`. `db_table = "[app].[product]"` passe le schéma : `mssql-django` ne cite pas un nom déjà entre crochets. Les clés des vues sont des `CompositePrimaryKey`.
- **Procédures** : `cursor.execute("EXEC app.X @p = %s", [...])`, dans `procedures.py`. Un paramètre à `None` est omis, la procédure prend alors son défaut, qui est `NULL`.
- **Pagination** : `Paginator` de Django. Il lance `SELECT COUNT_BIG(*)`, puis la page. Après la fin, la seconde requête n'est pas envoyée.
- **Échappement** : `__contains` traite lui-même `%`, `_` et `[`.

### Allers-retours SQL

Le pilote prépare chaque requête paramétrée (`sp_prepexec`) et la libère à la fermeture du curseur (`sp_unprepare`). Cela fait **deux appels au serveur par requête paramétrée**. Relevé côté serveur, `GetBalance` compris :

| Route | Requêtes | Appels avec `sp_unprepare` |
| --- | --- | --- |
| liste | 3 (2 après la fin) | 6 (4) |
| détail | 2 | 4 |
| panier | 4 (3 s'il est vide) | 7 (5) |
| achat, mode hold | 4 | 8 |
| commande | 2 | 4 |
| réservation | 2 | 4 |
| session, catégories | 1 | 2 |
| `/ping` | 0 | 0 |

- Le pilote a un réglage `use_prepare=False`, mais `mssql-django` ne l'expose pas. D'après le code, il refuse de toute façon une requête paramétrée jamais préparée. L'app garde donc le comportement par défaut.
- En mode lock, l'achat ajoute quatre échanges : `BEGIN`, `COMMIT`, puis `SELECT @@TRANCOUNT` et un second `COMMIT`, que `mssql-django` envoie pour revenir en autocommit. Aucun point de sauvegarde.
- Aucune requête de contrôle entre deux requêtes HTTP. `close_old_connections` n'envoie un `SELECT 1` qu'après une erreur SQL.

### Types envoyés

| Python | SQL |
| --- | --- |
| chaîne ASCII | `varchar` de la longueur de la valeur |
| chaîne avec un autre caractère | `nvarchar` de la longueur de la valeur |
| entier | `tinyint`, `smallint`, `int` ou `bigint` selon la valeur |
| `Decimal` | `numeric` à la précision de la valeur |

- Les codes et les jetons partent donc en `varchar`, comme en base. `lang` part en `varchar(2)` pour une colonne `nchar(2)`.
- Le texte préparé varie avec la longueur et la grandeur des valeurs. `TOP`, `OFFSET` et `FETCH` sont écrits en clair dans la requête : chaque page a son propre plan.
- **Effet sur le plan** : avec ces types ou avec ceux des colonnes (`nchar(2)`, `int`, `decimal(12,2)`, `nvarchar(200)`), mêmes opérateurs et même coût estimé, variantes B et C, pour un détail, une liste filtrée par prix et un compte avec recherche. Variantes A et `next` : non mesuré.

### Types rendus

| SQL | Python |
| --- | --- |
| `decimal` | `Decimal`, exact : `123456789012345.67` revient tel quel |
| `date` | `date` |
| `datetime2` | `datetime` sans fuseau, à la microseconde |

`USE_TZ` ne s'applique qu'aux champs des modèles, pas aux curseurs : `expiresAt` reçoit donc UTC dans la vue.

### Transactions

- Django active l'autocommit du pilote à l'ouverture de la connexion. Vérifié pendant trois paiements simultanés : aucune transaction ouverte en mode hold, une par achat en mode lock.
- Mode lock : `transaction.atomic(durable=True)`, une connexion, une transaction. Un refus ou une erreur annule.

## Processus, threads, connexions

- Gunicorn, workers `gthread`. Un thread prend une requête et la garde jusqu'à la réponse.
- `mssql-django` n'offre pas de réserve partagée. Chaque thread ouvre sa connexion et la garde (`CONN_MAX_AGE = None`). Le plafond se règle donc par le nombre de threads : `(CORE_DB_POOL − 1) / 2` par worker en mode hold, une connexion étant réservée à la reprise ; `CORE_DB_POOL / 2` en mode lock.
- Avec 20 connexions : 2 × 9 threads plus la reprise en mode hold, soit 19 connexions au plus ; 2 × 10 en mode lock. Vérifié avec 200 requêtes simultanées, cinq fois par mode : 19 connexions au plus en hold, 20 en lock, uniquement des `200`.
- 24 threads au total et environ 140 Mo pour le conteneur après cette charge en mode lock. Image de 261 Mo.
- La réserve interne du pilote est coupée (`DATABASE_CONNECTION_POOLING = False`) : elle ferait double emploi.

**Ce que ce modèle coûte.** Un thread occupé par un paiement garde sa connexion, même en mode hold, sans transaction ouverte. Dix-huit paiements lents occupent toute l'app : les autres requêtes attendent, `/ping` compris. Mesuré avec 30 achats simultanés dont le paiement dépasse son délai : `/ping` répond en 5,6 s. Les apps qui rendent leur connexion pendant l'appel n'ont pas cette limite.

### Choix du nombre de workers

Le pilote libère le GIL pendant une requête : quatre threads qui attendent chacun une seconde en SQL finissent en 1,03 s. Le reste du travail (ORM, sérialiseurs, JSON) tient le GIL, donc un seul processus n'utilise guère plus d'un processeur.

Essai k6, 40 clients, 10 s, lectures seules (liste et détail), variante C :

| Workers × threads | Requêtes/s | Médiane | p95 | Mémoire |
| --- | --- | --- | --- | --- |
| 1 × 19 | 796 | 46 ms | 70 ms | 94 Mo |
| **2 × 9** | 1438 et 1484 | 27 et 30 ms | 47 et 51 ms | 142 Mo |
| 3 × 6 | 1403 | 16 ms | 59 ms | 189 Mo |
| 4 × 4 | 1349 | 31 ms | 52 ms | 235 Mo |

Avec paniers et achats, base remise à neuf avant chaque essai : 906 et 853 requêtes/s en 2 × 9, contre 617 et 634 en 1 × 19. Un worker par processeur est donc retenu. La version de Python sans GIL n'a pas été essayée : `mssql-python` n'a pas de roue pour elle.

## Reprise

- Un thread par worker (`recovery.py`), lancé par `gunicorn.conf.py` en mode hold seulement. Un verrou de fichier (`flock`) en choisit un. Le noyau libère le verrou à la mort du processus, sans nettoyage ni supervision.
- L'autre solution était une commande de gestion dans un processus à part. Il aurait fallu la relancer en cas de mort et lui transmettre l'arrêt. `django.tasks` ne fournit pas d'exécutant.
- Vérifié en tuant (`SIGKILL`) le worker qui tenait le verrou, avec une commande en attente : tous les `/ping` ont répondu, et la commande a été réglée 15 s après la réponse `202`.

## Arrêt et reprise du conteneur

- `docker stop` : 2,4 s au repos, code 0. Gunicorn laisse jusqu'à 2 s aux connexions HTTP gardées ouvertes. Pendant un achat dont le paiement ne répond pas, l'app termine, répond `201`, puis s'arrête avec le code 0, en 5 s.
- Prête environ 0,6 s après `docker start`, y compris après `docker kill`.
- Sessions SQL tuées côté serveur au repos : 120 lectures sur 120 répondent `200`, le pilote ODBC rouvre la connexion. Tuées sous charge : 10 réponses `500` sur 800, puis uniquement des `200`. `CONN_HEALTH_CHECKS` reste à `False`, car il ajouterait un `SELECT 1` à chaque requête HTTP.

## Fourni d'office

- Django : ORM, `Paginator`, cache, `transaction.atomic`, vérification de `Host`, taille maximale du corps (2,5 Mo).
- REST framework : sérialiseurs, montants en chaîne à nombre fixe de décimales (`DecimalField`), authentification, en-têtes `WWW-Authenticate` et `Retry-After`. Le corps n'est lu qu'au premier accès à `request.data`, donc après l'authentification : `401` avant `400` sans rien ajouter.
- Cache : `LocMemCache`, ou `DummyCache` quand `CATALOG_CACHE_SECONDS` vaut 0.

## Ajouté

- Paquets : `gunicorn`, et `urllib3` pour le paiement, parce que son délai couvre la connexion et la réponse ensemble, et que son client se partage entre threads. Django n'a pas de client HTTP.
- `config/environment.py` : lecture et vérification des variables. Une valeur invalide arrête l'app au démarrage.
- `fields.py` : champs stricts. Ceux de REST framework acceptent `"2"`, `1.0` et `"２"` pour un entier, `12345` pour une chaîne, `"20260203"` et `"2026-2-3"` pour une date, et `"1e2"` pour un prix.
- `errors.py` : une exception par refus du contrat, et la forme d'erreur commune.

## Retiré du gabarit

Admin, utilisateurs, sessions, messages, fichiers statiques, gabarits HTML, courriel, ASGI, `SECRET_KEY` et la base `bench_django`. Il reste un seul middleware, `CommonMiddleware`, qui pose `Content-Length`. Il n'y a donc plus de `migrate` à lancer.

En local : `uv run --env-file .env.example manage.py runserver 5005`. `runserver` ne lance pas la reprise.

## Frictions rencontrées

- `mssql-django` importe `pyodbc` même avec `mssql-python`. Dans `python:3.14-slim` : `ImportError: libodbc.so.2: cannot open shared object file: No such file or directory`. L'image installe `libodbc2`, et `libkrb5-3`, `libgssapi-krb5-2` et `libltdl7` que demande ODBC Driver 18.
- Une date avant 1753 donnait `500` : `RuntimeError: Date out of range for SQL Server (1753-9999)`. Le pilote applique la limite de `datetime` au type `date`. Les dates partent donc en chaîne `AAAA-MM-JJ`.
- En local sur macOS, `CORE_DB_HOST=localhost` a fonctionné, puis échoué : `Client unable to establish connection; DDBC Error: [Microsoft]TCP Provider: Error code 0x2726`. `127.0.0.1` fonctionne ; c'est la valeur de `.env.example`. Cause non établie. Le conteneur n'est pas touché.
- Un JSON très imbriqué donnait `500` : `JSONParser` ne traite pas `RecursionError`. Réglé par `BoundedDepthJSONParser`.

## Contournements prévus d'avance

Lus dans le code avant d'écrire l'app ; les défauts n'ont pas tous été provoqués.

- `request.query_params` est converti en dictionnaire simple : sinon REST framework lit `q=` ou `sort=` comme un paramètre absent.
- La négociation de contenu est fixée à JSON : sinon `?format=xml` donne `404`, alors qu'un paramètre inconnu doit être ignoré, et `Accept: application/xml` donne `406`.
- `trim_whitespace=False` sur les textes : sinon `"abcdefgh\n"` devient une clé valide.
- `UNAUTHENTICATED_USER = None` : sinon REST framework charge `django.contrib.auth`.
- Journal : avec `DEBUG = False`, Django envoie ses erreurs par courriel seulement, et `django.request` note chaque réponse 4xx. Les erreurs vont à la console, et les 4xx ne sont pas notées.
- `retries=False` sur `urllib3`, qui relance par défaut trois fois.

## Limites

- Un corps envoyé en `Transfer-Encoding: chunked` est lu comme vide par Django : `400`. Un corps absent donne aussi `400`, réservation comprise.
- Une ligne de requête de plus de 8 190 caractères est refusée par Gunicorn, en HTML (`414`).
- Le délai de 3 s vaut pour chaque appel au paiement. Service muet : `POST` puis `GET`, 6 s avant le `202`. La commande reste en attente, puis la reprise la règle au retour du service. En mode lock, elle est refusée (`402`) ; le contrat ne tranche que le cas « introuvable ».
- Le cache est propre à chaque worker, borné à 5 000 entrées. Les deux workers peuvent servir des versions différentes. `get_or_set` ne regroupe pas les lectures simultanées : 100 demandes d'un même détail absent ont donné 8 requêtes SQL.
- Un client qui raccroche n'interrompt rien. Vérifié pour l'achat dans les deux modes : une commande confirmée, un encaissement, `200` au rejeu.
- `Retry-After` vaut toujours 60 : `EnterCode` ne dit pas combien de temps attendre.
- Mode lock : un arrêt brutal laisse des encaissements sans commande, comme prévu par le contrat (4 dans l'essai `crash`).
- `HEAD` répond, mais Gunicorn écrit un avertissement à chaque fois.
- Le lecteur HTTP en C de Gunicorn (`gunicorn[fast]`) n'est pas installé : pas de roue Linux pour Python 3.14. Gain non mesuré.
- Coût des sérialiseurs REST framework face à des dictionnaires simples : non mesuré.
