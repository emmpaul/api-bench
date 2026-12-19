# Rails : notes

Rails 8.1.4.1 en mode API, `activerecord-sqlserver-adapter` 8.1.5, `tiny_tds` 3.4.1, Puma 8.2.0, Ruby 4.0.10. Comportements relevés sur la base du dépôt, conteneur linux/arm64 de deux processeurs.

## Accès à la base

- **Pilote** : `tiny_tds`, sur FreeTDS (DB-Library). La gem précompilée contient FreeTDS : l'image n'installe aucun paquet pour lui.
- **Chiffrement** : par défaut la connexion est en clair. L'adaptateur n'a pas d'option pour cela ; `config/freetds.conf`, désigné par `FREETDSCONF`, l'exige. Certificat non vérifié. Coût en lecture : 2 118 à 2 380 requêtes/s chiffrées, 2 384 à 2 493 en clair, soit peu de chose au regard de la dispersion.
- **Vues** : trois modèles Active Record en lecture seule, avec clés composées.
- **Procédures** : `EXEC app.X @p = @0` avec des paramètres typés, dans `core_procedures.rb`. `execute_procedure`, fourni par l'adaptateur, met les valeurs entre guillemets dans le texte, sans paramètres. Il n'est pas utilisé.
- **Pagination** : `count`, puis `offset` et `limit`. Après la fin, la seconde requête n'est pas envoyée.

### Ce qui part vers SQL Server

`tiny_tds` ne sait envoyer que du texte. L'adaptateur écrit donc un lot `EXEC sp_executesql N'…', N'@0 nchar(2)', @0 = N'fr'` : le serveur reçoit de vrais paramètres typés et réutilise ses plans, mais les valeurs passent par l'échappement de l'adaptateur.

| Valeur | Type envoyé |
| --- | --- |
| `lang` | `nchar(2)` |
| jeton, code | `varchar(200)`, `varchar(40)` |
| numéro de commande, clé de tentative, encaissement, clé client | `varchar(64)` |
| prix | `decimal(12,2)` |
| date | `date` |
| lignes du panier | `nvarchar(max)` |

Ce sont les types des colonnes. Effet sur le plan face à d'autres types : non mesuré.

### Types rendus

| SQL | Ruby |
| --- | --- |
| `decimal` | `BigDecimal`, exact : `123456789012345.67` revient tel quel |
| `date` | `Date` |
| `datetime2` | `Time` en UTC |

`format("%.2f", …)` fait passer un `BigDecimal` par un flottant. `Amount` le convertit d'abord en `Rational`, qui reste exact.

### Allers-retours SQL

`GetBalance` compris, une fois l'app chaude :

| Route | Requêtes |
| --- | --- |
| liste | 3 (2 après la fin) |
| détail | 2 |
| panier | 4 (3 s'il est vide) |
| achat | 4 en mode hold, 6 en mode lock (`BEGIN` et `COMMIT`) |
| commande, réservation | 2 |
| session, catégories | 1 |
| `/ping` | 0 |

- Pas de `SELECT 1` entre deux requêtes : l'adaptateur regarde seulement l'état local du client.
- Ouvrir une connexion coûte le login et 11 lots (`SET`, `SELECT @@version`, `DBCC USEROPTIONS`…).
- Active Record lit la structure de chaque vue une fois par worker, au premier usage. Le premier détail et la première liste font donc des requêtes de plus.

### Session et transactions

- Isolation `READ COMMITTED`, options `ANSI` actives, `ARITHABORT` inactif, `TEXTSIZE` 2147483647.
- Vérifié pendant trois paiements lents simultanés : aucune transaction ouverte en mode hold, une par achat en mode lock.
- `timeout: 30000` dans `database.yml`. Sans ce réglage, `tiny_tds` abandonne après 5 s : 8 achats sur une même carte en mode lock, chacun avec un paiement de 3 s, donnaient 6 réponses `500`, `TinyTds::Error: TDS server connection timed out`.

## Processus, threads, connexions

- Puma, deux workers de 10 threads, `preload_app!`. Le processus maître n'ouvre aucune connexion avant de créer les workers.
- La réserve d'Active Record est propre à chaque worker : `CORE_DB_POOL / WEB_CONCURRENCY`, soit 10. La reprise prend sa connexion dans la même réserve.
- Plafond vérifié avec 200 requêtes simultanées, dans les deux modes : 20 connexions au plus, uniquement des `200`.
- **La connexion est rendue pendant le paiement.** Depuis Rails 7.2, une requête SQL prend une connexion et la rend, sauf si le code appelle `.connection` ; `permanent_connection_checkout = :disallowed` l'interdit. Vérifié avec une seule connexion par worker et huit paiements de 3 s en cours : dix détails ont répondu en 5 à 62 ms.
- **La limite est le thread.** Vingt paiements lents occupent les vingt threads. Avec 30 achats dont le paiement dépasse son délai, `/ping` attend environ 2 s.
- `tiny_tds` libère le verrou global de Ruby pendant une requête, mais pas pendant le login : d'après son code, ouvrir une connexion fige le worker.

### Choix du nombre de threads

Essai k6, 40 clients, 10 s, lectures seules (liste et détail), variante C, connexion en clair :

| Workers × threads | Requêtes/s | Médiane | p95 | Mémoire |
| --- | --- | --- | --- | --- |
| 1 × 10 | 1478 et 1520 | 25 ms | 32 à 33 ms | 156 Mo |
| 2 × 5 | 2080 à 2214 | 17 à 18 ms | 23 à 26 ms | 224 Mo |
| **2 × 10** | 2228 à 2506 | 15 à 16 ms | 23 à 27 ms | 232 à 235 Mo |
| 2 × 16 | 1960 à 2177 | 17 à 19 ms | 27 à 30 ms | 239 à 243 Mo |
| 2 × 25 | 1867 et 2131 | 17 à 20 ms | 28 à 31 ms | 245 Mo |
| 3 × 7 | 2214 et 2232 | 17 ms | 26 ms | 298 Mo |

Au-delà de 10 threads, les threads en trop attendent une connexion et le débit baisse. Plus de threads aideraient les paiements lents en mode hold ; le réglage reste à 10, pour les deux modes.

### YJIT et jemalloc

- YJIT est actif, par défaut de Rails 8.1 quand la version de Ruby le contient. Même essai : 2 173 et 2 413 requêtes/s avec, 1 606 et 1 625 sans, pour environ 30 Mo de plus.
- jemalloc est préchargé, comme dans le `Dockerfile` que génère Rails. Effet faible ici : 232 Mo avec, 242 Mo sans, même débit.

## Reprise

- Un thread par worker, lancé par `config/puma.rb` en mode hold seulement. Un verrou de fichier (`flock`) en choisit un, et le noyau le libère à la mort du processus. Solid Queue demanderait ses propres tables.
- Vérifié : une seule lecture des commandes ouvertes toutes les 5 s pour toute l'app. Chacun des deux workers d'origine a été tué (`SIGKILL`) avec une commande en attente : la commande a été réglée en 15 et 17 s, Puma a relancé le worker. À la mort du second, une requête `/ping` sur 144 a échoué.

## Arrêt et reprise du conteneur

- `docker stop` : 0,4 s au repos, code 0. Pendant un achat au paiement lent, l'app termine, répond `201`, puis s'arrête avec le code 0, en 3,1 s.
- Prête environ 0,6 s après `docker start`, y compris après `docker kill`.
- Sessions SQL tuées côté serveur pendant des lectures : 6 800 réponses `200` sur 6 800 en trois essais. Active Record rouvre la connexion et relance une lecture. Les procédures qui écrivent ne sont jamais relancées ; leur coupure en plein vol n'a pas été provoquée.

## Fourni d'office

- Active Record, Active Model (formulaires, types, validations), `rescue_from`, `Rails.cache`, `ETag` et `304`, RuboCop, Brakeman, bundler-audit.
- Cache : `MemoryStore`, ou `NullStore` quand `CATALOG_CACHE_SECONDS` vaut 0.

## Ajouté

- `app/forms`, `app/types`, `app/validators` : entrées strictes. Les types d'Active Model convertissent en silence (`"2"`, `1.0`, `"abc"` en entier).
- `payment_gateway.rb` : `Net::HTTP` dans un `ConnectionPool`. Les délais de `Net::HTTP` sont séparés (ouverture, lecture, écriture) et repartent à chaque lecture ; `Timeout.timeout(3)` borne l'échange entier. `max_retries = 0`, car il relance par défaut une requête idempotente.
- `config/initializers/request_body.rb` et `json_body` : Rails lit le corps avant le contrôleur, donc un JSON illisible donnerait `400` avant le `401`. Il change aussi `[null]` en `[]`. Le contrôleur lit le corps lui-même, après l'authentification.
- `authentication.rb` : le jeton est lu par une expression stricte. `authenticate_with_http_token` découpe sur `,` et `;` et accepte `Token token=…`.

## Retiré du gabarit

Action Mailer, Active Job, Active Storage, Action Cable, migrations, `credentials.yml.enc`, Thruster, CORS, traductions. `SECRET_KEY_BASE` est une valeur fixe et sans usage réel dans `compose.yaml`, car Rails refuse de démarrer sans elle en production.

En local, depuis `apps/rails` : `set -a; . ./.env.example; set +a; bin/rails server`. Puma n'a alors aucun worker et la reprise n'est pas lancée.

## Frictions rencontrées

- L'adaptateur écrit ceci au premier usage de chaque vue, dans chaque worker : `No view definition found, possible permissions problem.` puis `Please run GRANT VIEW DEFINITION TO your_user;`. Sans effet : `bench_api` n'a pas ce droit, et n'en a pas besoin.
- Un texte mal encodé donnait `500` : `ArgumentError (invalid byte sequence in UTF-8)`. Active Model appelle `blank?` sur la valeur avant le validateur. Le corps et `X-Client-Key` sont donc contrôlés à l'entrée.
- `?category` sans `=` vaut `nil` pour Rails, comme un paramètre absent. Il est converti en chaîne vide, donc refusé.
- `sanitize_sql_like` n'échappe pas `[`, qui est un joker de SQL Server.
- Bootsnap reconnaît un fichier à sa taille et à sa date. Un fichier modifié puis rétabli dans la même seconde, à taille égale, a resservi l'ancienne version ; `rm -rf tmp/cache/bootsnap` règle le cas.
- Bundler se plaint d'un utilisateur sans dossier personnel : `` `/home/app` is not a directory. `` L'image le crée.

## Limites

- Une URL mal encodée (`/products/%FF`, `q=%ZZ`) donne `400` même avec un mauvais jeton : Rails la refuse avant le contrôleur.
- Puma répond lui-même, sans corps JSON, à un verbe inconnu (`501`), à un `Host` illisible et à une chaîne de requête de plus de 10 240 caractères (`400`).
- Aucune taille maximale de corps : 2 Mo sont acceptés. `config.hosts` est vide en production, donc tout `Host` est accepté.
- `/products/01` vaut `/products/1`.
- `q` réduit à un emoji rend tous les produits. La même recherche écrite à la main en SQL fait de même : cela vient de la collation de la base.
- Le délai de 3 s vaut pour chaque appel au paiement. Service muet : `POST` puis `GET`, 6 s avant le `202`, et la reprise règle la commande au retour du service. En mode lock, elle est refusée (`402`).
- Mode lock : une attente de verrou de plus de 30 s donne `500`. Obtenu avec 12 achats sur la même carte, chacun avec un paiement de 3 s : 10 refus normaux et 2 réponses `500`.
- Mode lock : un arrêt brutal laisse des encaissements sans commande, comme prévu par le contrat (4 et 6 dans deux essais `crash`).
- Le cache est propre à chaque worker, qui peuvent donc servir des versions différentes. Il ne regroupe pas les lectures simultanées : 130 demandes d'un même détail, dont 100 à la fois, ont donné 14 requêtes SQL.
- Un client qui raccroche n'interrompt rien. Vérifié pour l'achat dans les deux modes : un encaissement, `200` au rejeu.
- `Retry-After` vaut toujours 60 : `EnterCode` ne dit pas combien de temps attendre.
