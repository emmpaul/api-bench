-- État initial et vérifications. Rien ici n'est visible des API.
USE bench_core;
GO
SET QUOTED_IDENTIFIER ON;
GO
-- Soldes de départ, pour prouver que chaque baisse a son débit.
SELECT card_id, balance INTO bench.card_baseline FROM legacy.card;
ALTER TABLE bench.card_baseline ALTER COLUMN card_id int NOT NULL;
ALTER TABLE bench.card_baseline ADD CONSTRAINT pk_card_baseline PRIMARY KEY (card_id);
CREATE TABLE bench.baseline (max_order_id int, max_order_line_id int);
INSERT bench.baseline SELECT (SELECT MAX(order_id) FROM legacy.orders), (SELECT MAX(order_line_id) FROM legacy.order_line);
-- Encaissements exportés du service de paiement avant chaque vérification.
CREATE TABLE bench.charge (order_number varchar(20) NOT NULL, amount decimal(12,2) NOT NULL, status varchar(10) NOT NULL, charge_id varchar(64) NULL);
-- Une rangée par débit tenté par la caisse simulée.
CREATE TABLE bench.till_sample (
    sample_id int IDENTITY(1,1) PRIMARY KEY, run varchar(40) NOT NULL, started_at datetime2(3) NOT NULL,
    elapsed_ms int NOT NULL, error_number int NULL
);
GO
-- Remet les données à l'état initial sans régénérer les grosses tables.
CREATE OR ALTER PROCEDURE bench.Reset
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    UPDATE r SET status = 'A' FROM legacy.sale_registry r JOIN app.booking b ON b.sale_id = r.sale_id;
    UPDATE c SET balance = b.balance, updated_at = '2026-01-01'
    FROM bench.card_baseline b JOIN (SELECT DISTINCT card_id FROM legacy.card_movement) m ON m.card_id = b.card_id
    JOIN legacy.card c ON c.card_id = b.card_id;
    UPDATE legacy.supplier_code SET status = 'F', booking_number = NULL, assigned_at = NULL WHERE status = 'U';
    DECLARE @order_id int, @line_id int;
    SELECT @order_id = max_order_id, @line_id = max_order_line_id FROM bench.baseline;
    DELETE legacy.orders WHERE order_id > @order_id;
    DELETE legacy.order_line WHERE order_line_id > @line_id;
    TRUNCATE TABLE legacy.card_movement;
    TRUNCATE TABLE app.session;
    TRUNCATE TABLE app.code_attempt;
    TRUNCATE TABLE app.cart_line;
    TRUNCATE TABLE app.open_order;
    TRUNCATE TABLE app.open_order_line;
    TRUNCATE TABLE app.booking;
    TRUNCATE TABLE bench.charge;
    TRUNCATE TABLE bench.till_sample;
    -- Deux sessions toutes faites pour la conformité : une expirée, une dont le panier contient un produit retiré.
    DECLARE @expired varchar(64) = LOWER(CONVERT(varchar(64), CRYPT_GEN_RANDOM(32), 2)),
            @stale varchar(64) = LOWER(CONVERT(varchar(64), CRYPT_GEN_RANDOM(32), 2)), @now datetime2(3) = SYSUTCDATETIME();
    INSERT app.session (token_hash, kind, sale_id, card_id, catalog_id, created_at, expires_at)
    VALUES (HASHBYTES('SHA2_256', @expired), 'C', 100420, 100420, 1, DATEADD(hour, -3, @now), DATEADD(hour, -1, @now)),
           (HASHBYTES('SHA2_256', @stale), 'C', 100430, 100430, 1, @now, DATEADD(hour, 2, @now));
    INSERT app.cart_line (session_id, product_id, quantity)
    SELECT s.session_id, p.product_id, 1
    FROM app.session s CROSS JOIN (SELECT MIN(product_id) AS product_id FROM legacy.product WHERE is_active = 'N') p WHERE s.card_id = 100430;
    SELECT @expired AS expired_token, @stale AS stale_cart_token;
END
GO
-- Une rangée par règle violée. Aucun résultat : tout est juste.
-- @recovered = 1 exige aussi qu'aucune commande ne soit restée ouverte (à lancer après la reprise).
CREATE OR ALTER PROCEDURE bench.CheckInvariants @recovered bit = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT rule_name, COUNT(*) AS violations, MIN(sample) AS sample FROM (
        SELECT 'solde négatif' AS rule_name, CONCAT('carte ', card_id) AS sample FROM legacy.card WHERE balance < 0
        UNION ALL
        SELECT 'solde sans débit correspondant', CONCAT('carte ', b.card_id, ' : départ ', b.balance, ', débits ', ISNULL(m.total, 0), ', solde ', c.balance)
        FROM bench.card_baseline b JOIN legacy.card c ON c.card_id = b.card_id
        LEFT JOIN (SELECT card_id, SUM(amount) AS total FROM legacy.card_movement GROUP BY card_id) m ON m.card_id = b.card_id
        WHERE b.balance - ISNULL(m.total, 0) <> c.balance
        UNION ALL
        SELECT 'débit web différent de la commande', CONCAT('commande ', COALESCE(o.order_number, m.reference))
        FROM (SELECT reference, SUM(amount) AS total FROM legacy.card_movement WHERE source = 'WEB' GROUP BY reference) m
        FULL JOIN app.open_order o ON o.order_number = m.reference
        WHERE ISNULL(m.total, 0) <> CASE WHEN o.status = 'confirmed' OR (o.status = 'pending' AND o.mode = 'hold') THEN o.gift_amount ELSE 0 END
        UNION ALL
        SELECT 'bon réservé plus d''une fois', CONCAT('vente ', sale_id) FROM app.booking GROUP BY sale_id HAVING COUNT(*) > 1
        UNION ALL
        SELECT 'code fournisseur remis plus d''une fois', supplier_code FROM app.booking GROUP BY supplier_code HAVING COUNT(*) > 1
        UNION ALL
        SELECT 'réservation et code fournisseur en désaccord', COALESCE(b.booking_number, s.booking_number)
        FROM app.booking b FULL JOIN (SELECT * FROM legacy.supplier_code WHERE status = 'U') s ON s.supplier_code_id = b.supplier_code_id
        WHERE b.booking_number IS NULL OR s.booking_number IS NULL OR b.booking_number <> s.booking_number
        UNION ALL
        SELECT 'bon réservé encore actif', b.booking_number FROM app.booking b JOIN legacy.sale_registry r ON r.sale_id = b.sale_id WHERE r.status <> 'U'
        UNION ALL
        SELECT 'commande confirmée sans encaissement exact', o.order_number FROM app.open_order o
        LEFT JOIN bench.charge c ON c.order_number = o.order_number AND c.status = 'approved'
        WHERE o.status = 'confirmed' AND o.credit_amount > 0 AND (c.amount IS NULL OR c.amount <> o.credit_amount)
        UNION ALL
        SELECT 'encaissement sans commande confirmée', c.order_number FROM bench.charge c
        LEFT JOIN app.open_order o ON o.order_number = c.order_number AND (o.status = 'confirmed' OR (@recovered = 0 AND o.status = 'pending'))
        WHERE c.status = 'approved' AND o.order_number IS NULL
        UNION ALL
        SELECT 'commande confirmée absente des tables legacy', o.order_number FROM app.open_order o
        LEFT JOIN legacy.orders l ON l.order_number = o.order_number
        WHERE (CASE o.status WHEN 'confirmed' THEN 1 ELSE 0 END) <> (CASE WHEN l.order_id IS NULL THEN 0 ELSE 1 END)
        UNION ALL
        SELECT 'total de commande faux', o.order_number FROM app.open_order o
        JOIN (SELECT order_number, SUM(line_total) AS lines FROM app.open_order_line GROUP BY order_number) l ON l.order_number = o.order_number
        WHERE o.subtotal <> l.lines OR o.total <> o.subtotal + o.tax1_amount + o.tax2_amount OR o.total <> o.gift_amount + o.credit_amount
        UNION ALL
        SELECT 'commande restée ouverte', order_number FROM app.open_order WHERE status = 'pending' AND @recovered = 1
    ) v GROUP BY rule_name ORDER BY rule_name;
END
GO
