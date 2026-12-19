-- Codes utilisables par la conformité, k6 et les mesures SQL : actifs, valides et sans doublon.
USE bench_core;
GO
SELECT CAST(ROW_NUMBER() OVER (ORDER BY c.card_id) AS int) AS n, c.card_id, c.card_code, c.balance, b.catalog_id
INTO bench.card_pool
FROM legacy.card c JOIN legacy.batch b ON b.batch_code = c.batch_code
JOIN (SELECT card_code FROM legacy.card GROUP BY card_code HAVING COUNT(*) = 1) u ON u.card_code = c.card_code
WHERE c.status = 'A' AND c.balance > 0 AND c.valid_until > '2030-01-01' AND c.card_id NOT BETWEEN 100000 AND 100500;
ALTER TABLE bench.card_pool ALTER COLUMN n int NOT NULL;
ALTER TABLE bench.card_pool ADD CONSTRAINT pk_card_pool PRIMARY KEY (n);
GO
SELECT TOP (60000) CAST(ROW_NUMBER() OVER (ORDER BY r.sale_id) AS int) AS n, r.sale_id, r.sale_code, b.catalog_id
INTO bench.voucher_pool
FROM legacy.sale_registry r JOIN legacy.batch b ON b.batch_code = r.batch_code
JOIN (SELECT sale_code FROM legacy.sale_registry WHERE kind = 'V' GROUP BY sale_code HAVING COUNT(*) = 1) u ON u.sale_code = r.sale_code
WHERE r.status = 'A' AND r.kind = 'V' AND r.valid_until > '2030-01-01' AND r.batch_code <> 'B041' AND r.sale_id % 7 = 0
ORDER BY r.sale_id;
ALTER TABLE bench.voucher_pool ALTER COLUMN n int NOT NULL;
ALTER TABLE bench.voucher_pool ADD CONSTRAINT pk_voucher_pool PRIMARY KEY (n);
GO
