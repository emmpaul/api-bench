-- Données fictives et reproductibles. Chaque valeur vient d'une empreinte de « graine:numéro » :
-- deux générations donnent les mêmes rangées. Les dates sont fixes pour la même raison.
USE bench_core;
GO
SET NOCOUNT ON;
GO
-- Table de numéros, pour générer par lots sans boucle rangée par rangée.
CREATE TABLE bench.numbers (n int NOT NULL PRIMARY KEY);
INSERT bench.numbers WITH (TABLOCK)
SELECT TOP (500000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL))
FROM sys.all_columns a CROSS JOIN sys.all_columns b;
GO
INSERT legacy.tax VALUES ('T1', 0.06000, 1), ('T2', 0.08875, 2);
INSERT legacy.batch
SELECT CONCAT('B', FORMAT(n, '000')), 1 + (n - 1) % 4, NULL, CONCAT('Lot ', n) FROM bench.numbers WHERE n <= 40;
-- Lot lié à un fournisseur qui n'a aucun code : seul moyen de vérifier le refus « plus de code ».
INSERT legacy.batch VALUES ('B041', 1, 999, 'Lot sans code fournisseur');
INSERT legacy.category
SELECT n, CONCAT(N'Catégorie ', FORMAT(n, '00')), CONCAT(N'Category ', FORMAT(n, '00')) FROM bench.numbers WHERE n <= 40;
INSERT legacy.region SELECT n, CONCAT(N'Région ', FORMAT(n, '00')) FROM bench.numbers WHERE n <= 12;
-- Le fournisseur 1 ne majore pas ses prix : il porte les produits à prix fixe des cas de calcul.
INSERT legacy.supplier
SELECT n, CASE WHEN n = 1 THEN N'Fournisseur Conformité' ELSE CONCAT(N'Fournisseur ', FORMAT(n, '000')) END, CASE WHEN n = 1 THEN 0 ELSE n % 16 END
FROM bench.numbers WHERE n <= 200;
-- Quatre catalogues ; les catégories 1 et 2 sont visibles dans tous.
INSERT legacy.catalog_category SELECT 1, n FROM bench.numbers WHERE n <= 40;
INSERT legacy.catalog_category SELECT 2, n FROM bench.numbers WHERE n <= 20;
INSERT legacy.catalog_category SELECT 3, n FROM bench.numbers WHERE n <= 2 OR n BETWEEN 21 AND 40;
INSERT legacy.catalog_category SELECT 4, n FROM bench.numbers WHERE n = 2 OR (n <= 40 AND n % 2 = 1);
GO
-- Produits 1 à 12 : noms et prix fixes, sans promotion (contract/pricing-cases.json et la suite de conformité).
INSERT legacy.product
SELECT v.id, 1, CASE WHEN v.id <= 6 THEN 1 ELSE 2 END, CASE WHEN v.id % 2 = 1 THEN 1 ELSE 2 END, v.fr, v.en,
       CONCAT(N'Description de conformité ', v.id), CONCAT(N'Compliance description ', v.id), v.price, 'Y', '2026-01-01'
FROM (VALUES
    (1, 12.00, N'Conformité Figue', N'Compliance Fig'),
    (2, 4.00, N'Conformité Amande', N'Compliance Almond'),
    (3, 0.01, N'Conformité Citron 50% zeste', N'Compliance Lemon 50% zest'),
    (4, 99.99, N'Conformité Banane 50 zeste', N'Compliance Banana 50 zest'),
    (5, 0.40, N'Conformité Dune_sel', N'Compliance Dune_salt'),
    (6, 1234.56, N'Conformité Eau Dune sel', N'Compliance Water Dune salt'),
    (7, 20.00, N'Conformité Gelée [abc] rose', N'Compliance Jelly [abc] pink'),
    (8, 33.33, N'Conformité Huile', N'Compliance Oil'),
    (9, 0.08, N'Conformité Ivoire', N'Compliance Ivory'),
    (10, 57.25, N'Conformité Jasmin', N'Compliance Jasmine'),
    (11, 4.00, N'Conformité Kiwi', N'Compliance Kiwi'),
    (12, 4.00, N'Conformité Kiwi', N'Compliance Kiwi')) v(id, price, fr, en);

WITH r AS (
    SELECT n, h = HASHBYTES('SHA2_256', CONCAT('api-bench-1:product:', n)) FROM bench.numbers WHERE n BETWEEN 13 AND 10000
), x AS (
    SELECT n,
        a = CAST(SUBSTRING(h, 1, 4) AS int) & 0x7fffffff, b = CAST(SUBSTRING(h, 5, 4) AS int) & 0x7fffffff,
        c = CAST(SUBSTRING(h, 9, 4) AS int) & 0x7fffffff, d = CAST(SUBSTRING(h, 13, 4) AS int) & 0x7fffffff,
        e = CAST(SUBSTRING(h, 17, 4) AS int) & 0x7fffffff, f = CAST(SUBSTRING(h, 21, 4) AS int) & 0x7fffffff,
        t = LOWER(CONVERT(varchar(64), h, 2))
    FROM r
)
INSERT legacy.product
SELECT n, 2 + a % 199, 1 + b % 40, 1 + c % 12,
       CONCAT(w1.fr, N' ', w2.fr, N' ', FORMAT(n, '00000')), CONCAT(w2.en, N' ', w1.en, N' ', FORMAT(n, '00000')),
       CONCAT(N'Description fictive. ', REPLICATE(t + N' ', 4)), CONCAT(N'Fictional description. ', REPLICATE(t + N' ', 4)),
       5 + (f % 29500) / 100.0, CASE WHEN f % 50 = 0 THEN 'N' ELSE 'Y' END, '2026-01-01'
FROM x
JOIN (VALUES (0, N'Lampe', N'lamp'), (1, N'Chaise', N'chair'), (2, N'Table', N'table'), (3, N'Tasse', N'cup'),
             (4, N'Horloge', N'clock'), (5, N'Boîte', N'box'), (6, N'Étagère', N'shelf'), (7, N'Gourde', N'bottle')) w1(id, fr, en)
  ON w1.id = d % 8
JOIN (VALUES (0, N'bleue', N'Blue'), (1, N'verte', N'Green'), (2, N'pliante', N'Folding'), (3, N'légère', N'Light'),
             (4, N'ronde', N'Round'), (5, N'moderne', N'Modern'), (6, N'ancienne', N'Antique'), (7, N'compacte', N'Compact')) w2(id, fr, en)
  ON w2.id = e % 8;

-- Promotions : 2 950 par produit (une sur trois est passée) et 50 par catégorie, jamais les catégories 1 et 2.
WITH x AS (
    SELECT n, h = HASHBYTES('SHA2_256', CONCAT('api-bench-1:promotion:', n)) FROM bench.numbers WHERE n <= 3000
)
INSERT legacy.promotion
SELECT n,
       CASE WHEN n > 50 THEN 13 + (CAST(SUBSTRING(h, 1, 4) AS int) & 0x7fffffff) % 9988 END,
       CASE WHEN n <= 50 THEN 3 + n % 38 END,
       5 * (1 + (CAST(SUBSTRING(h, 5, 4) AS int) & 0x7fffffff) % 8),
       CASE WHEN n % 3 = 0 THEN '2020-01-01' ELSE '2026-01-01' END,
       CASE WHEN n % 3 = 0 THEN '2024-12-31' ELSE '2035-12-31' END
FROM x;
GO
-- Cartes : 500 000, dont une sur dix active avec un solde. Les 250 dernières reprennent le code d'une autre.
WITH r AS (
    SELECT n, h = HASHBYTES('SHA2_256', CONCAT('api-bench-1:card:', n)),
           hc = HASHBYTES('SHA2_256', CONCAT('api-bench-1:card:', CASE WHEN n > 499750 THEN (n - 499750) * 10 ELSE n END))
    FROM bench.numbers
), x AS (
    SELECT n, hc, a = CAST(SUBSTRING(h, 9, 4) AS int) & 0x7fffffff, b = CAST(SUBSTRING(h, 13, 4) AS int) & 0x7fffffff FROM r
)
INSERT legacy.card WITH (TABLOCK) (card_code, batch_code, balance, status, issued_at, valid_until, updated_at, note)
SELECT 'C' + LEFT(CONVERT(varchar(64), hc, 2), 13), CONCAT('B', RIGHT(CONCAT('00', 1 + a % 40), 3)),
       CASE WHEN n % 10 = 0 THEN 20 + (b % 48000) / 100.0 WHEN n % 10 IN (1, 2) THEN 0 WHEN n % 10 = 3 THEN (b % 5000) / 100.0 ELSE 0 END,
       CASE WHEN n % 10 IN (0, 1, 2) THEN 'A' WHEN n % 10 = 9 THEN 'X' ELSE 'I' END,
       DATEADD(minute, a % 2500000, '2021-01-01'), CASE WHEN n % 10 = 2 THEN '2024-12-31' ELSE '2031-12-31' END,
       '2026-01-01', 'carte fictive'
FROM x ORDER BY n;
GO
-- Cas fixes pour la conformité : quarante cartes à 50,00 et une carte qui expire le 30 juin 2027.
UPDATE legacy.card SET balance = 50 WHERE card_id BETWEEN 100010 AND 100400 AND card_id % 10 = 0;
UPDATE legacy.card SET valid_until = '2027-06-30' WHERE card_id = 100410;
GO
-- Registre des ventes : 500 000 cartes, 5 440 000 bons, puis 60 000 bons en double (1 %).
INSERT legacy.sale_registry WITH (TABLOCK) (sale_code, kind, batch_code, store_code, sold_at, valid_until, amount, status, pos_ref, note)
SELECT card_code, 'C', batch_code, CONCAT('S', RIGHT(CONCAT('0000', card_id % 900), 5)), issued_at, valid_until, 100, 'A',
       CONCAT('POS-', card_id), 'vente fictive de carte'
FROM legacy.card ORDER BY card_id;
GO
DECLARE @start int = 500000, @stop int = 6000000, @size int = 500000;
WHILE @start < @stop
BEGIN
    WITH r AS (
        SELECT id = @start + n,
               src = CASE WHEN @start + n > 5940000 THEN 500000 + (@start + n - 5940000) * 90 ELSE @start + n END
        FROM bench.numbers WHERE n <= @size
    ), x AS (
        SELECT id, h = HASHBYTES('SHA2_256', CONCAT('api-bench-1:sale:', src)) FROM r
    ), y AS (
        SELECT id, h, a = CAST(SUBSTRING(h, 9, 4) AS int) & 0x7fffffff, b = CAST(SUBSTRING(h, 13, 4) AS int) & 0x7fffffff FROM x
    )
    INSERT legacy.sale_registry WITH (TABLOCK) (sale_code, kind, batch_code, store_code, sold_at, valid_until, amount, status, pos_ref, note)
    SELECT 'V' + LEFT(CONVERT(varchar(64), h, 2), 13), 'V', CONCAT('B', RIGHT(CONCAT('00', 1 + a % 40), 3)),
           CONCAT('S', RIGHT(CONCAT('0000', b % 900), 5)), DATEADD(minute, a % 2500000, '2021-01-01'),
           CASE WHEN b % 5 = 0 THEN '2024-12-31' ELSE '2031-12-31' END, 25 + b % 200,
           CASE WHEN b % 10 < 2 THEN 'A' WHEN b % 10 < 9 THEN 'U' ELSE 'X' END,
           CONCAT('POS-', id), 'vente fictive de bon'
    FROM y ORDER BY id;
    SET @start += @size;
    CHECKPOINT;
    RAISERROR('sale_registry : %d rangées', 0, 1, @start) WITH NOWAIT;
END
GO
-- Le bon dont le fournisseur n'a aucun code.
UPDATE legacy.sale_registry SET batch_code = 'B041'
WHERE sale_id = (SELECT MIN(sale_id) FROM legacy.sale_registry WHERE sale_id > 600000 AND kind = 'V' AND status = 'A' AND valid_until > '2030-01-01');
GO
WITH x AS (SELECT n, h = HASHBYTES('SHA2_256', CONCAT('api-bench-1:order:', n)) FROM bench.numbers),
y AS (SELECT n, a = CAST(SUBSTRING(h, 1, 4) AS int) & 0x7fffffff, b = CAST(SUBSTRING(h, 5, 4) AS int) & 0x7fffffff FROM x),
z AS (SELECT n, a, subtotal = CAST(10 + (b % 30000) / 100.0 AS decimal(12,2)) FROM y)
INSERT legacy.orders WITH (TABLOCK) (order_number, card_id, ordered_at, subtotal, tax_total, total, gift_amount, credit_amount, channel, status)
SELECT CONCAT('L', RIGHT(CONCAT('000000000', n), 10)), 1 + a % 500000, DATEADD(minute, a % 2500000, '2021-01-01'),
       subtotal, t.tax, subtotal + t.tax, subtotal + t.tax, 0, 'STORE', 'C'
FROM z CROSS APPLY (SELECT tax = CAST(ROUND(subtotal * 0.06, 2) + ROUND(subtotal * 0.08875, 2) AS decimal(12,2))) t ORDER BY n;

INSERT legacy.order_line WITH (TABLOCK) (order_id, product_id, quantity, unit_price, line_total)
SELECT o.order_id, 1 + (o.order_id * 7 + k.k * 3331) % 10000, k.k, 10, 10 * k.k
FROM legacy.orders o CROSS JOIN (VALUES (1), (2), (3)) k(k) ORDER BY o.order_id, k.k;
GO
INSERT legacy.supplier_code WITH (TABLOCK) (supplier_id, code, status)
SELECT 1 + n % 200, 'F' + LEFT(CONVERT(varchar(64), HASHBYTES('SHA2_256', CONCAT('api-bench-1:supplier:', n)), 2), 15), 'F'
FROM bench.numbers WHERE n <= 25000 ORDER BY n;
GO
CHECKPOINT;
GO
