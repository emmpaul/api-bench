# Contrat commun

Ce dossier fixe ce que les sept apps partagent : le contrat HTTP (`openapi.yaml`), la suite de conformité et les cas de calcul. Une app est terminée quand la suite passe sans modification.

Le domaine est fictif : un portail de cartes-cadeaux posé sur une vieille base que d'autres systèmes modifient aussi.

## Règles HTTP

- JSON en UTF-8, noms de champs en `camelCase`.
- Un montant est toujours une **chaîne** à deux décimales (`"12.07"`), jamais un nombre JSON. Un taux est une chaîne à cinq décimales (`"0.08875"`).
- Jeton de session : `Authorization: Bearer <jeton>`. Absent, inconnu ou expiré : `401 invalid_session`.
- Toute erreur a la forme `{"error": "<code>", "message": "<texte libre>"}`. La suite vérifie le statut et `error`, jamais `message`.
- Une entrée invalide donne toujours `400 invalid_request`, quel que soit le statut par défaut du framework.
- Le jeton est vérifié avant le corps et les paramètres.
- Types JSON stricts : `"2"` ou `1.5` pour un entier donne `400`. Un entier au-delà de 2147483647 aussi. Un paramètre inconnu est ignoré ; `"date": null` vaut une date absente.

| Route | Jeton | Succès | Refus |
| --- | --- | --- | --- |
| `GET /ping` | non | `200 {"status":"ok"}`, sans toucher la base | |
| `POST /sessions` | non | `201` | `400`, `403 code_refused`, `429 too_many_attempts` (avec `Retry-After`) |
| `GET /categories` | non | `200` | `400` |
| `GET /products` | oui | `200` | `400`, `401` |
| `GET /products/{id}` | oui | `200` | `400`, `401`, `404 product_not_found` |
| `PUT /cart` | oui | `200` | `400`, `401`, `409 wrong_session_kind`, `422 product_unavailable` |
| `POST /checkout` | oui | `201`, `200` (rejeu), `202` (en attente) | `400`, `401`, `402 payment_declined`, `409 wrong_session_kind`, `409 cart_empty`, `422 product_unavailable` |
| `GET /orders/{number}` | oui | `200` | `401`, `404 order_not_found` |
| `POST /bookings` | oui | `201`, `200` (rejeu par la même session) | `400`, `401`, `409 wrong_session_kind`, `409 voucher_already_booked`, `409 no_code_available` |

### `POST /sessions`

En-tête `X-Client-Key` obligatoire (1 à 64 caractères). Corps : `code` (1 à 40 caractères), `date` facultative (`AAAA-MM-JJ`), date à laquelle le code doit être valide, aujourd'hui par défaut.

Réponse : `{"token", "kind": "card"|"voucher", "balance": "120.00"|null, "expiresAt"}`. `expiresAt` est en ISO 8601 avec décalage explicite ; une session dure 120 minutes. Le solde est `null` pour un bon. Le code n'est jamais renvoyé.

Un code inconnu, inactif (bon déjà utilisé compris), expiré ou en double donne exactement la même réponse `403 code_refused`.

Limites, comptées en base sur 60 secondes : 10 essais ratés par client, 5 essais ratés par code. Au-delà : `429`, même pour un code valide. `Retry-After` : entier de 1 à 60.

### `GET /categories`

`lang` : `fr` (défaut) ou `en`. Réponse : `{"items": [{"id", "name"}]}`, triée par `id`.

### `GET /products`

Paramètres : `lang` (`fr` par défaut), `category`, `region` (entiers positifs), `minPrice`, `maxPrice` (décimaux positifs, deux décimales au plus, 9999999999.99 au plus), `q` (1 à 50 caractères, recherche dans le nom), `sort` (`name` par défaut, `price`, `-price`), `page` (1 par défaut), `pageSize` (24 par défaut, 100 au plus).

Réponse : `{"items": [{"id", "name", "categoryId", "regionId", "supplier", "price"}], "page", "pageSize", "total"}`. À égalité, trier par `id` croissant. `minPrice` plus grand que `maxPrice`, ou une page après la fin : liste vide et `total` exact. Les caractères `%`, `_` et `[` de `q` sont littéraux.

Les produits visibles dépendent du lot de la carte : filtrer la vue par le `catalog_id` de la session. Une session de bon a aussi un catalogue et lit les produits de la même façon.

### `GET /products/{id}`

Comme un élément de la liste, plus `description`. Un produit hors du catalogue de la session donne `404`.

### `PUT /cart`

Corps : `{"lines": [{"productId", "quantity"}]}`, 50 lignes au plus, quantité de 1 à 99, pas de `productId` répété. Une liste vide vide le panier et rend des montants à `"0.00"`, les deux taxes comprises.

Réponse : `{"lines": [{"productId", "name", "quantity", "unitPrice", "lineTotal"}], "subtotal", "taxes": [{"code", "rate", "amount"}], "total", "balance", "giftAmount", "creditAmount"}`, lignes triées par `productId`, noms en français.

**C'est l'app qui calcule ces montants**, en décimal :

- `subtotal` = somme de `unitPrice × quantity` ;
- chaque taxe = `subtotal × rate`, arrondie **une seule fois** au cent, la demie s'éloignant de zéro (`1.065` donne `1.07`, pas `1.06`) ;
- `total` = `subtotal` + les taxes ;
- `giftAmount` = le plus petit de `balance` et `total` ; `creditAmount` = `total − giftAmount`.

`HoldOrder` et `LockOrder` refont le calcul en SQL : les deux doivent concorder. Les cas communs sont dans `pricing-cases.json`.

### `POST /checkout`

Corps : `attemptKey` (8 à 64 caractères parmi `A-Za-z0-9_-`) et `paymentToken` (1 à 64 caractères). La réponse a la forme de `GET /orders/{number}`.

- Premier envoi confirmé : `201`. Même clé renvoyée ensuite : `200`, même corps.
- Paiement refusé : `402`, et le même `402` au second envoi.
- La clé est propre à la session. Au rejeu, un autre `paymentToken` ou un panier modifié ne change rien au premier résultat.
- Le panier est vidé si la commande est confirmée, gardé si elle est refusée.
- Issue encore inconnue : `202`, avec `"status": "pending"`. La reprise tranche ensuite.

### `GET /orders/{number}`

`{"number", "status": "pending"|"confirmed"|"declined", "lines": [{"productId", "quantity", "unitPrice", "lineTotal"}], "subtotal", "taxes", "total", "giftAmount", "creditAmount"}`. Une commande d'une autre session donne `404`.

### `POST /bookings`

Corps : `{"date"}` facultative (`AAAA-MM-JJ`). Réponse : `{"number", "supplierCode", "date"}`, `date` pouvant être `null`.

## Suite de conformité

```sh
BASE_URL=http://localhost:5011 node --test contract/conformance/
```

| Variable | Rôle |
| --- | --- |
| `BASE_URL` | app à vérifier (`http://localhost:5011`) |
| `PAYMENT_URL` | service de paiement vu de l'hôte (`http://localhost:5100`) |
| `CHECKOUT_MODE` | `hold` (défaut) ou `lock`, comme dans l'app vérifiée |
| `FIXTURES` | autre chemin vers `fixtures.json` |

La suite dépense des soldes et des bons : `node scripts/fixtures.mjs` régénère `fixtures.json` avant chaque passage. Sa forme est dans `conformance/fixtures.example.json`.

| Champ | Contenu |
| --- | --- |
| `cards` | cartes actives uniques, sur au moins deux catalogues ; jamais dépensées |
| `fiftyCards` | cartes uniques de solde exactement 50.00, dépensées par la suite |
| `emptyCards` | cartes uniques de solde 0.00 |
| `datedCard` | carte valide à `validDate`, pas à `invalidDate` |
| `vouchers` | bons libres, valides à `bookingDate` et pas à `bookingInvalidDate` |
| `catalogVoucher` | bon libre et son catalogue, jamais réservé par la suite |
| `usedVoucherCode` | bon déjà réservé : refusé comme un code inconnu |
| `noCodeVoucherCode` | bon valide dont le fournisseur n'a plus de code libre |
| `expiredToken` | jeton d'une session expirée |
| `staleCartToken` | session de carte valide dont le panier contient un produit retiré depuis |
| `catalogTotals` | nombre de produits visibles par catalogue, une seule langue |
| `hiddenProductIds[c]` | produits visibles dans un autre catalogue, mais pas dans `c` |

`node --test` lance les fichiers en parallèle : chaque test a donc ses propres codes. Pour un nouveau test, ajoute son nom à la liste de `conformance/support.mjs`.

## Porte SQL

Les API se connectent à `bench_core` avec le compte restreint `bench_api`. Elles ne voient que le schéma `app`.

Chaque procédure retourne **un seul jeu de résultats**. Un refus métier est une valeur de la colonne `outcome`, jamais une erreur SQL.

### Vues

| Vue | Colonnes |
| --- | --- |
| `app.product` | `catalog_id int`, `lang nchar(2)`, `product_id int`, `name nvarchar(200)`, `description nvarchar(1000)`, `category_id int`, `region_id int`, `supplier nvarchar(100)`, `price decimal(12,2)` ; clé : les trois premières |
| `app.category` | `lang nchar(2)`, `category_id int`, `name nvarchar(100)` |
| `app.tax_rate` | `tax_code nvarchar(10)`, `rate decimal(9,5)`, `position int` |

### Procédures

| Procédure | Colonnes retournées | `outcome` |
| --- | --- | --- |
| `app.EnterCode @code varchar(40), @client_key varchar(64), @on_date date = NULL` | `outcome, token, kind, balance, expires_at` | `ok`, `refused`, `limited` |
| `app.GetBalance @token varchar(200)` | `outcome, session_id, kind, catalog_id, balance` | `ok`, `unknown_session` |
| `app.SaveCart @token varchar(200), @lines nvarchar(max)` | `outcome` | `ok`, `unknown_session`, `wrong_kind`, `product_unavailable` |
| `app.HoldOrder @token varchar(200), @attempt_key varchar(64)` | `outcome, order_number, status, credit_amount` | `held`, `replay`, `unknown_session`, `wrong_kind`, `cart_empty`, `product_unavailable` |
| `app.ConfirmOrder @order_number varchar(64), @charge_id varchar(64) = NULL, @charged_amount decimal(12,2) = 0` | `outcome` | `confirmed` (aussi au rejeu), `amount_mismatch`, `not_pending`, `unknown_order` |
| `app.ReleaseOrder @order_number varchar(64)` | `outcome` | `released` (aussi au rejeu), `not_pending`, `unknown_order` |
| `app.ListOpenOrders @min_age_seconds int = 15, @max_rows int = 50` | `order_number, credit_amount` | aucun ; réserve les lignes à l'appelant pour 15 s |
| `app.LockOrder @token varchar(200), @attempt_key varchar(64)` | comme `HoldOrder` | `locked` au lieu de `held` |
| `app.FinishLockedOrder @order_number varchar(64), @approved bit, @charge_id varchar(64) = NULL, @charged_amount decimal(12,2) = 0` | `outcome` | `confirmed`, `declined`, `amount_mismatch`, `unknown_order` |
| `app.GetReceipt @token varchar(200), @order_number varchar(64)` | une rangée par ligne : `outcome, order_number, status, subtotal, tax1_code, tax1_rate, tax1_amount, tax2_code, tax2_rate, tax2_amount, total, gift_amount, credit_amount, product_id, quantity, unit_price, line_total`, triées par `product_id` | `ok`, `unknown_session`, `unknown_order` |
| `app.BookVoucher @token varchar(200), @on_date date = NULL` | `outcome, booking_number, supplier_code, on_date` | `booked`, `replay`, `already_booked`, `no_code`, `wrong_kind`, `refused`, `unknown_session` |

`@lines` est un tableau JSON `[{"productId": 1, "quantity": 2}]`. `refused` de `BookVoucher` donne `409 voucher_already_booked`.

## Paiement

Service simulé, `PAYMENT_URL` (`http://payment:5100` dans compose, `http://localhost:5100` depuis l'hôte).

- `POST /charges` `{"orderNumber", "amount": "12.07", "paymentToken"}` : `201 {"chargeId", "orderNumber", "amount", "status": "approved"}`, ou `402 {…, "status": "declined"}`. Idempotent par `orderNumber`.
- `GET /charges/{orderNumber}` : `200` avec le même corps, ou `404`.
- Jetons à issue forcée : `tok_ok`, `tok_declined`, `tok_timeout_charged` (encaissé, réponse jamais reçue), `tok_timeout_lost` (rien encaissé, réponse jamais reçue). Tout autre jeton suit les taux réglés.

Réglages du service, par variable d'environnement, puis à chaud par `PUT /config` :

| Réglage | Effet |
| --- | --- |
| `LATENCY_MS` | latence de `POST /charges`, en millisecondes (300) |
| `DECLINE_RATE` | part des paiements refusés (0.02) |
| `TIMEOUT_RATE` | part des délais dépassés (0.01), moitié encaissés, moitié perdus |

Délai côté app : **3 secondes**. Une erreur réseau se traite comme un délai dépassé. Si `credit_amount` vaut 0, l'app n'appelle pas le paiement.

### `CHECKOUT_MODE=hold`

1. `HoldOrder`. `replay` : répondre selon `status` (`confirmed` 200, `declined` 402, `pending` 202).
2. `POST /charges` si `credit_amount > 0`.
3. Accepté : `ConfirmOrder` (s'il rend `not_pending`, relire `GetReceipt` et répondre selon le statut). Refusé : `ReleaseOrder`, puis `402`.
4. Délai dépassé : `GET /charges/{n}`. Trouvé : suivre son `status`. Sinon : `202`, la reprise s'en charge.

Reprise, en tâche de fond de l'app, toutes les 5 secondes : `ListOpenOrders`, puis pour chaque commande `GET /charges/{n}` (sauf si `credit_amount` vaut 0 : confirmer). Encaissée : `ConfirmOrder`. Refusée ou introuvable : `ReleaseOrder`. Paiement injoignable : ne rien faire, réessayer au tour suivant.

### `CHECKOUT_MODE=lock`

Dans **une seule transaction** ouverte par l'app : `LockOrder`, `POST /charges`, `FinishLockedOrder`, `COMMIT`. Un refus appelle aussi `FinishLockedOrder` (`@approved = 0`) puis `COMMIT`, pour que le second envoi reçoive le premier résultat. Délai dépassé : `GET /charges/{n}` ; introuvable : traiter comme un refus.

## Variables d'environnement des apps

Dans son conteneur, chaque app écoute sur son port habituel (5001 à 5007) ; l'hôte le voit dix plus haut (5011 à 5017). Un serveur de développement resté ouvert ne peut donc pas être mesuré à la place du conteneur.

`PORT`, `CORE_DB_HOST`, `CORE_DB_PORT`, `CORE_DB_USER`, `CORE_DB_PASSWORD`, `CORE_DB_DATABASE` (`bench_core`), `CORE_DB_POOL` (total de connexions pour toute l'app), `PAYMENT_URL`, `CHECKOUT_MODE` (`hold` ou `lock`), `CATALOG_CACHE_SECONDS` (0 : aucun cache ; sinon durée du cache du framework sur `/categories`, `/products` et `/products/{id}`).
