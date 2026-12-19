# NestJS : notes

NestJS 12.7.3 en modules ES, TypeORM 1.1.4, pilote `mssql` 12.8.9 (tedious 20.6.0), Node 26.15.1. Comportements relevés sur la base du dépôt, conteneur de deux processeurs.

## Accès à la base

- **Vues** : trois classes `@ViewEntity`, lues par les `Repository` de TypeORM. Les colonnes sont déclarées avec `@Column` et non `@ViewColumn`, qui n'accepte pas de type SQL. Ce type sert aux paramètres : `lang` part en `nchar(2)`, les prix en `decimal(12,2)`, `q` en `nvarchar(200)`.
- **Type de `lang`** : `nchar(2)`, `nvarchar(2)` et `nvarchar(255)` donnent le même plan et le même coût estimé sur le détail d'un produit, variante C. Non mesuré sur les autres variantes.
- **Procédures** : `EntityManager.query('EXEC app.X @p = @0', [...])`, dans `CoreProcedures`. Une chaîne part en `nvarchar` de la longueur de sa valeur : le texte `sp_executesql` varie donc avec la taille du panier ou de la clé d'achat. Le plan des procédures, lui, ne change pas.
- **Pagination** : `count` puis `find`, soit un `COUNT(1)` et une requête `OFFSET … FETCH`. `findAndCount` avec un `select` compte autrement : `COUNT(DISTINCT(CONCAT(id, '|;|', nom, …)))`. Sans `select`, il lit aussi la description. Il n'est donc pas utilisé. Une page après la fin ne lance pas la seconde requête.
- **Allers-retours SQL par requête**, relevés côté serveur, `GetBalance` compris : liste 3 (2 après la fin), détail 2, panier 4 (3 s'il est vide), achat 4 en mode hold, commande 2, réservation 2, catégories 1, `/ping` 0. En mode lock s'ajoutent l'ouverture et la fin de la transaction.
- **Transactions** : `dataSource.transaction()`, en mode lock seulement. `CoreProcedures.within()` lie les procédures au gestionnaire de la transaction. Vérifié pendant un paiement : une transaction ouverte sur une session en mode lock, aucune en mode hold.

### Types rendus par le pilote

| SQL | JavaScript par défaut | Dans l'app |
| --- | --- | --- |
| `decimal` | `number`, un flottant | `Big` |
| `date` | `Date` à minuit | chaîne `AAAA-MM-JJ` |
| `datetime2` | `Date`, lue en heure locale par TypeORM | `Date` lue en UTC |

- Les conversions sont posées une fois, à la sortie du pilote, par `mssql.valueHandler`. Le flottant existe donc un instant dans tedious. Il n'y a pas de perte : `decimal(12,2)` et `decimal(9,5)` tiennent en 15 chiffres, et `Big` relit l'écriture courte du nombre, qui est la valeur d'origine. Une colonne de plus de 15 chiffres ne serait pas sûre.
- TypeORM force `useUTC: false`. Avec le fuseau `America/Toronto`, `10:20:30` devenait `15:20:30Z`. `useUTC: true` règle ce cas.
- Les calculs se font avec `big.js`. Un seul arrondi, au cent, la demie en s'éloignant de zéro. Le montant encaissé retourne à SQL Server en chaîne.

## Processus et connexions

- `node:cluster` : un processus principal, qui ne sert aucune requête, et un worker par processeur, donc deux. Node exécute le JavaScript sur un seul thread : un seul processus laisserait un processeur presque inutilisé.
- `CORE_DB_POOL` est partagé : 10 connexions par worker. Vérifié avec 200 requêtes simultanées : 20 connexions, 10 par worker, uniquement des `200`.
- La reprise ne tourne que dans un worker (`ORDER_RECOVERY=on`), et elle prend ses connexions dans la même réserve.
- Un worker mort est relancé après une seconde, avec le même rôle. Vérifié en tuant celui de la reprise (`SIGKILL`) avec une commande en attente : l'autre worker a répondu à tous les `/ping`, et la commande a été réglée 14 s après.
- Le cache mémoire est propre à chaque worker. Une même page peut être lue deux fois en base, et les deux workers peuvent servir des versions différentes pendant la durée du cache.
- 29 threads au total, environ 210 à 235 Mo pour le conteneur pendant les essais. Image de 360 Mo. Prête environ 0,6 s après `docker start`.
- `docker stop` : 0,2 s au repos, code 0. Pendant un achat, l'app termine l'achat, répond `201`, puis s'arrête avec le code 0. Après `docker kill` puis `docker start`, elle revient seule.

## Adaptateur HTTP

`NodeAdapter` (`@nestjs/platform-node`) remplace l'Express du gabarit. La documentation de Nest le recommande depuis la 12.3 et le décrit comme le plus rapide des trois : https://docs.nestjs.com/http/performance. Ce choix pèse surtout sur `/ping`. L'écart avec Express n'a pas été mesuré ici.

## Fourni d'office

- Injection de dépendances, gardes, filtres d'erreur, modules.
- `StandardSchemaValidationPipe` : les schémas Zod se passent directement à `@Body`, `@Query` et `@Param`.
- Paquets officiels : `@nestjs/config` (variables vérifiées au démarrage), `@nestjs/schedule` (`waitForCompletion` empêche deux tours de reprise de se chevaucher), `@nestjs/cache-manager`, `@nestjs/http-client`, `@nestjs/typeorm`.
- Arrêt propre avec `enableShutdownHooks()` : fin du tour de reprise, fin des requêtes en cours, puis fermeture des connexions.
- `cache.wrap` regroupe les lectures simultanées d'une même clé absente, dans un même worker.

## Ajouté

- Hors `@nestjs/*` : `zod`, `big.js`, `cacheable` (cache mémoire borné), et `cache-manager` et `keyv`, demandés par `@nestjs/cache-manager`.
- `cluster.ts` : Nest ne fournit pas de gestion de processus.
- La forme d'erreur du contrat, par un filtre global.
- Les entiers d'URL lus avec `^\d+$` : `Number()` accepte `0x10`, `1e2` et les espaces.
- L'échappement de `%`, `_` et `[` : `Like` de TypeORM ne le fait pas.

## Frictions rencontrées

- `mssql` ne contient pas ses types : `error TS7016: Could not find a declaration file for module 'mssql'`. Réglé par `@types/mssql`.
- `keyv` 6 s'installe par défaut, alors que `cache-manager` 7 et `cacheable` 2 utilisent la 5. Version fixée à `^5.6.0`.
- Une URL mal encodée (`/products/%FF`) donnait `500` avec `URIError: URI malformed` : le routeur lève une erreur qui n'est pas une `HttpException`. Le filtre la change en `400`, avec ou sans jeton, car elle survient avant la garde.
- `ConditionalModule` écrit une ligne de débogage à chaque démarrage quand la condition est fausse. Coupé par `debug: false`.

## Contournements

Les quatre premiers viennent de la lecture du code installé ; leur effet a été vérifié, pas toujours la panne qu'ils évitent.

- **Corps lu avant la garde** : un JSON mal formé avec un mauvais jeton donnerait `400` au lieu de `401`. Un middleware d'erreur traite un corps illisible comme absent. La garde répond `401`, sinon la validation répond `400`. Vérifié aussi avec un corps de 300 Ko, au-delà de la limite de 100 Ko.
- **Longueur des paramètres d'URL** : limitée à 100 caractères par défaut. Portée à la taille maximale des en-têtes, pour que la validation de l'app décide.
- **Relances HTTP** : `@nestjs/http-client` relance les `GET` par défaut. Désactivé, car le contrat fixe le délai.
- **Copie du cache** : `cacheable` clone chaque valeur par défaut. Désactivé, car les réponses en cache ne sont jamais modifiées.
- **Vérification des connexions** : par défaut, `mssql` envoie `SELECT 1;` avant chaque requête, soit un aller-retour de plus à chaque fois. Relevé en série depuis l'hôte : 0,98 ms par requête, contre 0,41 ms avec `validateConnection: 'socket'`, qui regarde seulement l'état de la connexion. C'est le réglage retenu. Après la coupure des 20 connexions côté serveur, 60 lectures sur 60 ont répondu `200`.

## Limites

- Un client qui raccroche n'annule pas la lecture en cours : ni TypeORM ni ce montage ne transmettent l'annulation. La requête SQL va à son terme.
- L'achat continue après une déconnexion. Vérifié dans les deux modes : une commande, un encaissement, et le rejeu rend `200`.
- Le délai de 3 s vaut pour chaque appel au paiement. Si le service ne répond plus du tout, le `POST` puis le `GET` prennent 6 s avant le `202`. La commande reste en attente tant que le paiement est muet, puis la reprise la règle.
- Mode lock : si le paiement est injoignable, même au `GET`, la commande est refusée. Le contrat ne tranche que le cas « introuvable ».
- Mode lock : un arrêt brutal pendant un paiement laisse un encaissement sans commande (5 dans l'essai `crash`). C'est le défaut attendu de ce mode.
- JavaScript ne distingue pas `1.0` de `1` : une quantité `1.0` est acceptée.
- `Retry-After` vaut toujours 60 : `EnterCode` ne dit pas combien de temps attendre.
- Le cache est borné à 5 000 entrées par worker, parce que `q` est libre.
- Si SQL Server redémarre pendant que l'app tourne : non mesuré.
- La connexion du gabarit à `bench_nestjs`, ses exemples et ses tests de bout en bout ont été retirés. Les tests de conformité couvrent les routes ; les tests unitaires couvrent le calcul du panier.
