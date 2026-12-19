# AdonisJS : notes

AdonisJS 7 (`@adonisjs/core` 7.7.2), Lucid 22.5.1, Knex 3.3.0, VineJS 4.4.0, modules ES, Node 26.15.1. Comportements relevés sur la base du dépôt, conteneur de deux processeurs.

## Accès à la base

- **Pilote** : le client `mssql` de Knex utilise `tedious` 20.6.0 directement ; le paquet `mssql` n'est pas installé. Connexion chiffrée, certificat non vérifié.
- **Vues** : trois modèles Lucid sur `app.product`, `app.category` et `app.tax_rate`, en lecture seule. Le modèle porte la conversion des montants (`consume`) et leur rendu en chaîne (`serialize`).
- **Procédures** : `rawQuery('EXEC app.X @p = ?', [...])`, dans `CoreProcedures`. Chaque valeur est un paramètre.
- **Types envoyés** : une chaîne part en `nvarchar` de la longueur de sa valeur (`lang` en `nvarchar(2)`, `minPrice` en `nvarchar(4)` pour `1.50`), un entier en `int`. Le texte `sp_executesql` varie donc avec la longueur des valeurs, par exemple celle du panier ou de la recherche.
- **Effet sur le plan** : `lang` en `nvarchar(2)` ou en `nchar(2)` donne les mêmes opérateurs et le même coût estimé, sur les variantes A, B, C et `next`, pour le détail, la liste, le compte, le filtre de prix et la recherche. Le prix en `nvarchar` ou en `decimal(12,2)` donne aussi le même coût.
- **Pagination** : `paginate` lance `select count(*) as [total]`, puis la page : `select top (@p0)` pour la première, `offset … rows fetch next` pour les suivantes. Une page après la fin lance quand même la seconde requête.
- **Allers-retours SQL par requête**, relevés côté serveur, `GetBalance` compris : liste 3 (2 si rien ne correspond), détail 2, panier 4 (3 s'il est vide), achat 4, commande 2, réservation 2, catégories 1, `/ping` 0. En mode lock, l'achat ajoute l'ouverture et la fin de la transaction.
- **Transactions** : `database.transaction()`, en mode lock seulement ; sortir par une erreur annule. Vérifié pendant trois paiements simultanés : trois sessions avec chacune une transaction en mode lock, aucune en mode hold.
- **Isolation** : `READ COMMITTED`, le défaut du pilote ; Knex n'en fixe pas. Si on en demande une autre, elle reste sur la connexion après le `COMMIT`. L'app n'en demande pas.

### Types rendus par le pilote

| SQL         | JavaScript par défaut | Dans l'app          |
| ----------- | --------------------- | ------------------- |
| `decimal`   | `number`, un flottant | `Big`               |
| `bigint`    | chaîne                | chaîne              |
| `date`      | `Date` à minuit UTC   | chaîne `AAAA-MM-JJ` |
| `datetime2` | `Date`, lue en UTC    | `Date`              |

- Le flottant existe donc un instant dans le pilote. `Big` relit son écriture courte, qui est la valeur d'origine : aucun écart sur 20 000 `decimal(12,2)` tirés au hasard. Une colonne de plus de 15 chiffres n'est pas sûre : `123456789012345.67` revient en `123456789012345.69`.
- Le type `DriverDecimal` interdit de calculer sur ce nombre sans passer par `exactDecimal`.
- L'heure lue est la même avec le fuseau `America/Toronto` : rien à régler.
- Les calculs se font avec `big.js`. Les prix des filtres et le montant encaissé partent vers SQL Server en chaîne, parce que Knex envoie un nombre à virgule en `float`.

## Processus et connexions

- `bin/cluster.ts`, avec `node:cluster` : un processus principal, qui ne sert aucune requête, et un worker par processeur, donc deux. Un seul processus Node laisserait un processeur presque inutilisé.
- `CORE_DB_POOL` est partagé : 10 connexions par worker. Vérifié avec 200 requêtes simultanées, cinq fois : 20 connexions au plus, 10 par worker, uniquement des `200`.
- `pool.min` vaut 0. Au-delà de 60 s d'attente d'une connexion, Knex lève une erreur, donc `500` (défaut lu dans le code, non provoqué).
- Une connexion reprise dans la réserve n'est pas vérifiée par un `SELECT 1` : Knex regarde seulement si elle est encore ouverte. Aucun réglage n'est donc nécessaire.
- Sessions SQL tuées côté serveur au repos : les 60 lectures suivantes répondent `200`. Tuées pendant 300 lectures : 37 réponses `500`, puis 200 lectures sur 200 en `200`.
- La reprise ne tourne que dans un worker (`ORDER_RECOVERY=on`) et prend ses connexions dans la même réserve.
- Un worker mort est relancé après une seconde, avec le même rôle. Vérifié en tuant celui de la reprise (`SIGKILL`) avec une commande en attente : tous les `/ping` ont répondu, et la commande a été réglée 17 s après l'achat.
- 36 threads au total. Environ 260 Mo pour le conteneur après 1 000 listes, 196 à 224 Mo pendant les essais k6. Image de 390 Mo. Prête environ 0,5 s après `docker start`.
- `docker stop` : moins de 0,4 s au repos, code 0, même pendant le démarrage. Pendant un achat, l'app termine l'achat, répond, puis s'arrête avec le code 0.
- Un client qui garde sa connexion ouverte retarde cet arrêt de quelques secondes : 9,4 s contre 3,2 s sans keep-alive, pour le même achat. Avec un paiement muet, 9,3 s. C'est juste sous les 10 s que Docker accorde par défaut.

## Fourni d'office

- Conteneur d'injection, middlewares nommés, fournisseurs avec étapes de démarrage et d'arrêt, variables vérifiées au démarrage (`start/env.ts`).
- VineJS : conversions et types déduits du schéma. `vine.number({ strict: true })` refuse `"2"`.
- Lucid : modèles, requêtes, pagination, transactions.
- `@adonisjs/cache` (paquet officiel, à installer) : durée de vie, cache mémoire borné, et regroupement des lectures simultanées. Vérifié : 100 lectures d'un même détail absent du cache donnent une requête SQL par worker. Un produit inexistant est gardé aussi.
- Arrêt ordonné : fin des requêtes, fin du tour de reprise, puis fermeture des connexions.
- Japa pour les tests : `node ace test` joue les cas de `contract/pricing-cases.json`.

## Ajouté

- Paquets : `@adonisjs/cache`, `big.js`.
- `bin/cluster.ts` : Adonis ne fournit pas de gestion de processus.
- `customer_session_middleware`, qui appelle `GetBalance`.
- La forme d'erreur du contrat : `ApiException` et le gestionnaire global.
- `json_body_middleware`, placé sur les routes après la session, à la place du lecteur de corps global du gabarit. Un corps illisible avec un mauvais jeton donne donc `401`. Il change aussi tout échec de lecture en `400`.
- Les entiers d'URL lus avec `^\d+$`.
- L'échappement de `%`, `_` et `[` : Knex ne le fait pas.

## Retiré du gabarit

Authentification, sessions, CORS, Shield, hachage, migrations, modèle `User`, client Tuyau et tests d'API. `config/encryption.ts` et `APP_KEY` restent : le serveur HTTP en a besoin, même sans cookie.

## Frictions rencontrées

- `node ace build` compile aussi les tests. Sans eux dans l'image de construction : `bin/test.ts(46,53): error TS2307: Cannot find module '../tests/bootstrap.js'`.
- `onBadUrl`, dans la configuration HTTP, perd le type de ses paramètres : `error TS7006` (type `any` implicite). Ils sont donc annotés.
- Un corps annoncé en `gzip` mais qui n'en est pas donnait `500`, avec `incorrect header check` (`Z_DATA_ERROR`) dans les journaux : l'erreur du lecteur de corps n'a pas de statut HTTP.
- Dans un worker, `app.terminate()` ne suffit pas : le canal avec le processus principal garde le worker en vie, et `docker stop` finissait par un `SIGKILL` après 10 s (code 137). Réglé par `cluster.worker?.disconnect()`.
- Un `SIGTERM` reçu pendant le démarrage bloquait parfois l'arrêt de la même façon, avec `Cannot resolve binding "logger" from the container` ou `ERR_IPC_CHANNEL_CLOSED`. Le signal n'est donc écouté qu'une fois l'app prête ; avant, il tue le worker, qui n'a rien en cours.

## Contournements prévus d'avance

Lus dans le code ou la documentation avant d'écrire l'app ; les défauts n'ont pas été provoqués.

- `convertEmptyStringsToNull` et `trimWhitespaces` sont coupés : sinon `"date": ""` vaudrait une date absente.
- `comma: false` pour les paramètres d'URL : sinon `q=a,b` devient un tableau.
- `request.validateUsing` mélange l'URL et le corps : chaque appel donne sa source avec `data`.
- `whereLike` et `whereILike` ajoutent un `COLLATE` sur la colonne. La recherche utilise `where('name', 'like', …)`, qui garde la collation de la base.
- `serialize: false` sur le cache mémoire : les valeurs gardées sont déjà des objets simples.

## Limites

- Une date avant l'an 100 (`0001-01-01`) est refusée avec `400`, alors qu'elle est valide pour SQL Server : VineJS ne la lit pas. L'app de référence l'accepte.
- `1.0` est accepté pour un entier : après `JSON.parse`, rien ne le distingue de `1`.
- Le cache est propre à chaque worker : une page peut être lue deux fois en base, et les deux workers peuvent servir des versions différentes pendant sa durée. Il est borné à 5 000 entrées par worker.
- Knex partage une même file de requêtes entre ses connexions SQL Server. D'après le code, une requête placée sur une connexion morte pourrait partir plus tard sur une autre. Non reproduit, sessions tuées sous charge comprises.
- Un client qui raccroche n'interrompt pas l'achat. Vérifié dans les deux modes : une commande confirmée, un encaissement, et `200` au rejeu.
- Mode lock : si le paiement ne répond pas, même au `GET`, la commande est refusée (`402` après 6 s). Le contrat ne tranche que le cas « introuvable ».
- Mode lock : un arrêt brutal laisse des encaissements sans commande, comme prévu par le contrat (2 dans l'essai `crash`).
- Coût des modèles Lucid face à des requêtes Knex simples : non mesuré.
