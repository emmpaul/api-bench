-- Procédures de la porte. Un refus métier est une valeur de « outcome », jamais une erreur SQL.
-- Jeton et numéro de commande sont déclarés plus longs que leur vraie taille : SQL Server coupe sans erreur
-- une valeur trop longue, et un jeton valide suivi de caractères en trop serait accepté.
USE bench_core;
GO
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO
CREATE OR ALTER PROCEDURE app.EnterCode
    @code varchar(40), @client_key varchar(64), @on_date date = NULL
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @now datetime2(3) = SYSUTCDATETIME(), @attempt_id bigint, @hash binary(32), @matches int,
            @sale_id int, @kind char(1), @batch varchar(10), @catalog_id int, @card_id int, @balance decimal(12,2), @ok bit = 0;
    SET @code = UPPER(LTRIM(RTRIM(@code)));
    SET @hash = HASHBYTES('SHA2_256', @code);
    SET @on_date = ISNULL(@on_date, CAST(GETDATE() AS date));

    -- L'essai est inscrit raté avant d'être compté : des essais simultanés ne passent pas tous sous la limite.
    INSERT app.code_attempt (client_key, code_hash, attempted_at, failed) VALUES (@client_key, @hash, @now, 1);
    SET @attempt_id = SCOPE_IDENTITY();
    IF (SELECT COUNT(*) FROM app.code_attempt WHERE client_key = @client_key AND attempted_at > DATEADD(second, -60, @now) AND failed = 1) > 10
       OR (SELECT COUNT(*) FROM app.code_attempt WHERE code_hash = @hash AND attempted_at > DATEADD(second, -60, @now) AND failed = 1) > 5
    BEGIN
        SELECT 'limited' AS outcome, CAST(NULL AS varchar(64)) AS token, CAST(NULL AS varchar(10)) AS kind,
               CAST(NULL AS decimal(12,2)) AS balance, CAST(NULL AS datetime2(3)) AS expires_at;
        RETURN;
    END

    -- MIN et COUNT ensemble : un seul passage suffit à trouver la vente et à voir un doublon.
    SELECT @matches = COUNT(*), @sale_id = MIN(sale_id), @kind = MIN(kind), @batch = MIN(batch_code)
    FROM app.sale_code WHERE sale_code = @code;

    IF @matches = 1 AND EXISTS (SELECT 1 FROM legacy.sale_registry
                                WHERE sale_id = @sale_id AND sale_code = @code AND status = 'A' AND valid_until >= @on_date)
    BEGIN
        SELECT @catalog_id = catalog_id FROM legacy.batch WHERE batch_code = @batch;
        IF @kind = 'V' AND @catalog_id IS NOT NULL SET @ok = 1;
        IF @kind = 'C' AND @catalog_id IS NOT NULL
        BEGIN
            SELECT @matches = COUNT(*), @card_id = MIN(card_id) FROM app.card_code WHERE card_code = @code;
            IF @matches = 1
                SELECT @balance = balance, @ok = 1 FROM legacy.card
                WHERE card_id = @card_id AND status = 'A' AND valid_until >= @on_date;
        END
    END

    IF @ok = 0
    BEGIN
        SELECT 'refused' AS outcome, CAST(NULL AS varchar(64)) AS token, CAST(NULL AS varchar(10)) AS kind,
               CAST(NULL AS decimal(12,2)) AS balance, CAST(NULL AS datetime2(3)) AS expires_at;
        RETURN;
    END

    DECLARE @token varchar(64) = LOWER(CONVERT(varchar(64), CRYPT_GEN_RANDOM(32), 2));
    -- L'expiration part de la fin de la recherche, qui peut durer des secondes en variante A.
    DECLARE @expires_at datetime2(3) = DATEADD(hour, 2, SYSUTCDATETIME());
    UPDATE app.code_attempt SET failed = 0 WHERE attempt_id = @attempt_id;
    -- Seule l'empreinte du jeton est gardée.
    INSERT app.session (token_hash, kind, sale_id, card_id, catalog_id, created_at, expires_at)
    VALUES (HASHBYTES('SHA2_256', @token), @kind, @sale_id, @card_id, @catalog_id, SYSUTCDATETIME(), @expires_at);
    SELECT 'ok' AS outcome, @token AS token, CAST(CASE @kind WHEN 'C' THEN 'card' ELSE 'voucher' END AS varchar(10)) AS kind,
           @balance AS balance, @expires_at AS expires_at;
END
GO
CREATE OR ALTER PROCEDURE app.GetBalance @token varchar(200)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @session_id bigint, @kind char(1), @catalog_id int, @card_id int, @balance decimal(12,2);
    SELECT @session_id = session_id, @kind = kind, @catalog_id = catalog_id, @card_id = card_id
    FROM app.session WHERE token_hash = HASHBYTES('SHA2_256', @token) AND expires_at > SYSUTCDATETIME();
    -- Toujours le solde vivant : la caisse a pu le changer depuis la dernière requête.
    IF @kind = 'C' SELECT @balance = balance FROM legacy.card WHERE card_id = @card_id;
    SELECT CASE WHEN @session_id IS NULL THEN 'unknown_session' ELSE 'ok' END AS outcome, @session_id AS session_id,
           CAST(CASE @kind WHEN 'C' THEN 'card' WHEN 'V' THEN 'voucher' END AS varchar(10)) AS kind,
           @catalog_id AS catalog_id, @balance AS balance;
END
GO
CREATE OR ALTER PROCEDURE app.SaveCart @token varchar(200), @lines nvarchar(max)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @session_id bigint, @kind char(1), @catalog_id int;
    SELECT @session_id = session_id, @kind = kind, @catalog_id = catalog_id
    FROM app.session WHERE token_hash = HASHBYTES('SHA2_256', @token) AND expires_at > SYSUTCDATETIME();
    IF @session_id IS NULL BEGIN SELECT 'unknown_session' AS outcome; RETURN; END
    IF @kind <> 'C' BEGIN SELECT 'wrong_kind' AS outcome; RETURN; END
    DECLARE @cart TABLE (product_id int PRIMARY KEY, quantity int);
    INSERT @cart SELECT productId, quantity FROM OPENJSON(@lines) WITH (productId int, quantity int);
    IF EXISTS (SELECT 1 FROM @cart c WHERE NOT EXISTS (
        SELECT 1 FROM app.product p WHERE p.catalog_id = @catalog_id AND p.lang = N'fr' AND p.product_id = c.product_id))
    BEGIN SELECT 'product_unavailable' AS outcome; RETURN; END
    BEGIN TRAN;
    SELECT @session_id = session_id FROM app.session WITH (UPDLOCK, ROWLOCK) WHERE session_id = @session_id;
    DELETE app.cart_line WHERE session_id = @session_id;
    INSERT app.cart_line (session_id, product_id, quantity) SELECT @session_id, product_id, quantity FROM @cart;
    COMMIT;
    SELECT 'ok' AS outcome;
END
GO
-- Cœur commun à HoldOrder et LockOrder. Doit être appelé dans une transaction.
-- @debit = 1 retire le solde tout de suite (hold) ; 0 garde seulement la ligne verrouillée (lock).
CREATE OR ALTER PROCEDURE app.PlaceOrder
    @token varchar(200), @attempt_key varchar(64), @mode varchar(4), @outcome varchar(20) OUTPUT,
    @order_number varchar(20) OUTPUT, @status varchar(10) OUTPUT, @credit_amount decimal(12,2) OUTPUT
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @session_id bigint, @kind char(1), @catalog_id int, @card_id int, @balance decimal(12,2);
    SELECT @session_id = session_id, @kind = kind, @catalog_id = catalog_id, @card_id = card_id
    FROM app.session WHERE token_hash = HASHBYTES('SHA2_256', @token) AND expires_at > SYSUTCDATETIME();
    IF @session_id IS NULL BEGIN SET @outcome = 'unknown_session'; RETURN; END
    IF @kind <> 'C' BEGIN SET @outcome = 'wrong_kind'; RETURN; END

    -- Les prix se lisent avant de verrouiller la carte : la vue peut être lente.
    DECLARE @lines TABLE (product_id int PRIMARY KEY, quantity int, unit_price decimal(12,2), line_total decimal(12,2));
    INSERT @lines (product_id, quantity, unit_price, line_total)
    SELECT c.product_id, c.quantity, p.price, p.price * c.quantity
    FROM app.cart_line c
    LEFT JOIN app.product p ON p.catalog_id = @catalog_id AND p.lang = N'fr' AND p.product_id = c.product_id
    WHERE c.session_id = @session_id;

    -- Ce verrou sérialise les achats d'une même carte, donc aussi deux envois de la même tentative.
    SELECT @balance = balance FROM legacy.card WITH (UPDLOCK, ROWLOCK) WHERE card_id = @card_id AND status = 'A';
    IF @balance IS NULL BEGIN SET @outcome = 'unknown_session'; RETURN; END

    SELECT @order_number = order_number, @status = status, @credit_amount = credit_amount
    FROM app.open_order WHERE session_id = @session_id AND attempt_key = @attempt_key;
    IF @order_number IS NOT NULL BEGIN SET @outcome = 'replay'; RETURN; END
    IF NOT EXISTS (SELECT 1 FROM @lines) BEGIN SET @outcome = 'cart_empty'; RETURN; END
    IF EXISTS (SELECT 1 FROM @lines WHERE unit_price IS NULL) BEGIN SET @outcome = 'product_unavailable'; RETURN; END

    DECLARE @subtotal decimal(12,2), @c1 varchar(10), @r1 decimal(9,5), @a1 decimal(12,2), @c2 varchar(10), @r2 decimal(9,5),
            @a2 decimal(12,2), @total decimal(12,2), @gift decimal(12,2);
    SELECT @subtotal = SUM(line_total) FROM @lines;
    SELECT @c1 = tax_code, @r1 = rate FROM app.tax_rate WHERE position = 1;
    SELECT @c2 = tax_code, @r2 = rate FROM app.tax_rate WHERE position = 2;
    -- ROUND éloigne la demie de zéro. Un seul arrondi par taxe, sur le sous-total.
    SET @a1 = ROUND(@subtotal * @r1, 2);
    SET @a2 = ROUND(@subtotal * @r2, 2);
    SET @total = @subtotal + @a1 + @a2;
    SET @gift = CASE WHEN @balance < @total THEN @balance ELSE @total END;
    SET @credit_amount = @total - @gift;
    SET @order_number = 'W' + RIGHT('000000000' + CAST(NEXT VALUE FOR app.order_seq AS varchar(10)), 10);
    SET @status = 'pending';

    INSERT app.open_order (order_number, session_id, attempt_key, card_id, mode, status, subtotal, tax1_code, tax1_rate, tax1_amount,
                           tax2_code, tax2_rate, tax2_amount, total, gift_amount, credit_amount, created_at)
    VALUES (@order_number, @session_id, @attempt_key, @card_id, @mode, 'pending', @subtotal, @c1, @r1, @a1, @c2, @r2, @a2,
            @total, @gift, @credit_amount, SYSUTCDATETIME());
    INSERT app.open_order_line (order_number, product_id, quantity, unit_price, line_total)
    SELECT @order_number, product_id, quantity, unit_price, line_total FROM @lines;
    IF @mode = 'hold' AND @gift > 0
    BEGIN
        UPDATE legacy.card SET balance = balance - @gift, updated_at = GETDATE() WHERE card_id = @card_id;
        INSERT legacy.card_movement (card_id, amount, source, reference, created_at) VALUES (@card_id, @gift, 'WEB', @order_number, GETDATE());
    END
    SET @outcome = CASE @mode WHEN 'hold' THEN 'held' ELSE 'locked' END;
END
GO
-- Écrit la commande confirmée dans les tables de l'ancien système et vide le panier.
CREATE OR ALTER PROCEDURE app.WriteLegacyOrder @order_number varchar(64)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @order_id int;
    INSERT legacy.orders (order_number, card_id, ordered_at, subtotal, tax_total, total, gift_amount, credit_amount, charge_ref, channel, status)
    SELECT order_number, card_id, GETDATE(), subtotal, tax1_amount + tax2_amount, total, gift_amount, credit_amount, charge_id, 'WEB', 'C'
    FROM app.open_order WHERE order_number = @order_number;
    SET @order_id = SCOPE_IDENTITY();
    INSERT legacy.order_line (order_id, product_id, quantity, unit_price, line_total)
    SELECT @order_id, product_id, quantity, unit_price, line_total FROM app.open_order_line WHERE order_number = @order_number;
    DELETE c FROM app.cart_line c JOIN app.open_order o ON o.session_id = c.session_id WHERE o.order_number = @order_number;
END
GO
CREATE OR ALTER PROCEDURE app.HoldOrder @token varchar(200), @attempt_key varchar(64)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @outcome varchar(20), @order_number varchar(20), @status varchar(10), @credit decimal(12,2);
    BEGIN TRAN;
    EXEC app.PlaceOrder @token, @attempt_key, 'hold', @outcome OUTPUT, @order_number OUTPUT, @status OUTPUT, @credit OUTPUT;
    COMMIT;
    SELECT @outcome AS outcome, @order_number AS order_number, @status AS status, @credit AS credit_amount;
END
GO
CREATE OR ALTER PROCEDURE app.ConfirmOrder
    @order_number varchar(64), @charge_id varchar(64) = NULL, @charged_amount decimal(12,2) = 0
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @status varchar(10), @credit decimal(12,2), @outcome varchar(20);
    BEGIN TRAN;
    SELECT @status = status, @credit = credit_amount FROM app.open_order WITH (UPDLOCK, ROWLOCK)
    WHERE order_number = @order_number AND mode = 'hold';
    SET @outcome = CASE WHEN @status IS NULL THEN 'unknown_order' WHEN @status = 'confirmed' THEN 'confirmed'
                        WHEN @status <> 'pending' THEN 'not_pending' WHEN @credit <> ISNULL(@charged_amount, 0) THEN 'amount_mismatch' END;
    IF @outcome IS NULL
    BEGIN
        UPDATE app.open_order SET status = 'confirmed', charge_id = @charge_id, resolved_at = SYSUTCDATETIME() WHERE order_number = @order_number;
        EXEC app.WriteLegacyOrder @order_number;
        SET @outcome = 'confirmed';
    END
    COMMIT;
    SELECT @outcome AS outcome;
END
GO
CREATE OR ALTER PROCEDURE app.ReleaseOrder @order_number varchar(64)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @status varchar(10), @card_id int, @gift decimal(12,2), @outcome varchar(20);
    BEGIN TRAN;
    SELECT @status = status, @card_id = card_id, @gift = gift_amount FROM app.open_order WITH (UPDLOCK, ROWLOCK)
    WHERE order_number = @order_number AND mode = 'hold';
    SET @outcome = CASE WHEN @status IS NULL THEN 'unknown_order' WHEN @status = 'declined' THEN 'released' WHEN @status <> 'pending' THEN 'not_pending' END;
    IF @outcome IS NULL
    BEGIN
        UPDATE app.open_order SET status = 'declined', resolved_at = SYSUTCDATETIME() WHERE order_number = @order_number;
        IF @gift > 0
        BEGIN
            UPDATE legacy.card SET balance = balance + @gift, updated_at = GETDATE() WHERE card_id = @card_id;
            INSERT legacy.card_movement (card_id, amount, source, reference, created_at) VALUES (@card_id, -@gift, 'WEB', @order_number, GETDATE());
        END
        SET @outcome = 'released';
    END
    COMMIT;
    SELECT @outcome AS outcome;
END
GO
-- Réserve les commandes ouvertes à l'appelant pour 15 s : deux processus de reprise ne prennent pas les mêmes.
CREATE OR ALTER PROCEDURE app.ListOpenOrders @min_age_seconds int = 15, @max_rows int = 50
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @now datetime2(3) = SYSUTCDATETIME();
    UPDATE TOP (@max_rows) o SET claimed_until = DATEADD(second, 15, @now)
    OUTPUT inserted.order_number, inserted.credit_amount
    FROM app.open_order o WITH (READPAST, ROWLOCK, UPDLOCK)
    WHERE o.status = 'pending' AND o.mode = 'hold' AND o.created_at < DATEADD(second, -@min_age_seconds, @now)
      AND (o.claimed_until IS NULL OR o.claimed_until < @now);
END
GO
CREATE OR ALTER PROCEDURE app.LockOrder @token varchar(200), @attempt_key varchar(64)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    -- Sans transaction de l'appelant, le verrou tomberait avant l'encaissement.
    IF @@TRANCOUNT = 0 THROW 50001, 'LockOrder exige une transaction ouverte.', 1;
    DECLARE @outcome varchar(20), @order_number varchar(20), @status varchar(10), @credit decimal(12,2);
    EXEC app.PlaceOrder @token, @attempt_key, 'lock', @outcome OUTPUT, @order_number OUTPUT, @status OUTPUT, @credit OUTPUT;
    SELECT @outcome AS outcome, @order_number AS order_number, @status AS status, @credit AS credit_amount;
END
GO
CREATE OR ALTER PROCEDURE app.FinishLockedOrder
    @order_number varchar(64), @approved bit, @charge_id varchar(64) = NULL, @charged_amount decimal(12,2) = 0
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    IF @@TRANCOUNT = 0 THROW 50002, 'FinishLockedOrder exige la transaction de LockOrder.', 1;
    DECLARE @card_id int, @gift decimal(12,2), @credit decimal(12,2);
    SELECT @card_id = card_id, @gift = gift_amount, @credit = credit_amount FROM app.open_order
    WHERE order_number = @order_number AND mode = 'lock' AND status = 'pending';
    IF @card_id IS NULL BEGIN SELECT 'unknown_order' AS outcome; RETURN; END
    IF @approved = 1 AND @credit <> ISNULL(@charged_amount, 0) BEGIN SELECT 'amount_mismatch' AS outcome; RETURN; END
    UPDATE app.open_order SET status = CASE @approved WHEN 1 THEN 'confirmed' ELSE 'declined' END, charge_id = @charge_id,
           resolved_at = SYSUTCDATETIME() WHERE order_number = @order_number;
    IF @approved = 1
    BEGIN
        IF @gift > 0
        BEGIN
            UPDATE legacy.card SET balance = balance - @gift, updated_at = GETDATE() WHERE card_id = @card_id;
            INSERT legacy.card_movement (card_id, amount, source, reference, created_at) VALUES (@card_id, @gift, 'WEB', @order_number, GETDATE());
        END
        EXEC app.WriteLegacyOrder @order_number;
    END
    SELECT CASE @approved WHEN 1 THEN 'confirmed' ELSE 'declined' END AS outcome;
END
GO
CREATE OR ALTER PROCEDURE app.GetReceipt @token varchar(200), @order_number varchar(64)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @session_id bigint, @outcome varchar(20);
    SELECT @session_id = session_id FROM app.session
    WHERE token_hash = HASHBYTES('SHA2_256', @token) AND expires_at > SYSUTCDATETIME();
    SET @outcome = CASE WHEN @session_id IS NULL THEN 'unknown_session'
        WHEN NOT EXISTS (SELECT 1 FROM app.open_order WHERE order_number = @order_number AND session_id = @session_id) THEN 'unknown_order' ELSE 'ok' END;
    SELECT @outcome AS outcome, o.order_number, o.status, o.subtotal, o.tax1_code, o.tax1_rate, o.tax1_amount, o.tax2_code, o.tax2_rate,
           o.tax2_amount, o.total, o.gift_amount, o.credit_amount, l.product_id, l.quantity, l.unit_price, l.line_total
    FROM (SELECT 1 AS one) x
    LEFT JOIN app.open_order o ON o.order_number = @order_number AND o.session_id = @session_id
    LEFT JOIN app.open_order_line l ON l.order_number = o.order_number
    ORDER BY l.product_id;
END
GO
CREATE OR ALTER PROCEDURE app.BookVoucher @token varchar(200), @on_date date = NULL
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @session_id bigint, @kind char(1), @sale_id int, @code varchar(20), @matches int, @outcome varchar(20),
            @number varchar(20), @supplier_code varchar(30), @supplier_code_id int, @date date, @supplier_id int;
    SELECT @session_id = session_id, @kind = kind, @sale_id = sale_id
    FROM app.session WHERE token_hash = HASHBYTES('SHA2_256', @token) AND expires_at > SYSUTCDATETIME();
    IF @session_id IS NULL SET @outcome = 'unknown_session';
    ELSE IF @kind <> 'V' SET @outcome = 'wrong_kind';
    IF @outcome IS NULL
    BEGIN
        -- Un doublon a pu apparaître depuis l'ouverture de la session : le code est recherché de nouveau.
        SELECT @code = r.sale_code, @supplier_id = b.supplier_id
        FROM legacy.sale_registry r LEFT JOIN legacy.batch b ON b.batch_code = r.batch_code WHERE r.sale_id = @sale_id;
        SELECT @matches = COUNT(*) FROM app.sale_code WHERE sale_code = @code;
        BEGIN TRAN;
        UPDATE legacy.sale_registry SET status = 'U'
        WHERE sale_id = @sale_id AND @matches = 1 AND status = 'A' AND valid_until >= ISNULL(@on_date, CAST(GETDATE() AS date));
        IF @@ROWCOUNT = 1
        BEGIN
            DECLARE @taken TABLE (supplier_code_id int, code varchar(30));
            SET @number = 'R' + RIGHT('000000000' + CAST(NEXT VALUE FOR app.booking_seq AS varchar(10)), 10);
            UPDATE TOP (1) legacy.supplier_code WITH (READPAST, ROWLOCK, UPDLOCK)
            SET status = 'U', booking_number = @number, assigned_at = GETDATE()
            OUTPUT inserted.supplier_code_id, inserted.code INTO @taken
            WHERE status = 'F' AND (@supplier_id IS NULL OR supplier_id = @supplier_id);
            SELECT @supplier_code_id = supplier_code_id, @supplier_code = code FROM @taken;
            IF @supplier_code_id IS NULL
            BEGIN
                ROLLBACK;
                SELECT @outcome = 'no_code', @number = NULL;
            END
            ELSE
            BEGIN
                INSERT app.booking (booking_number, sale_id, session_id, supplier_code_id, supplier_code, on_date, created_at)
                VALUES (@number, @sale_id, @session_id, @supplier_code_id, @supplier_code, @on_date, SYSUTCDATETIME());
                COMMIT;
                SELECT @outcome = 'booked', @date = @on_date;
            END
        END
        ELSE
        BEGIN
            COMMIT;
            SELECT @outcome = CASE WHEN session_id = @session_id THEN 'replay' ELSE 'already_booked' END,
                   @number = CASE WHEN session_id = @session_id THEN booking_number END,
                   @supplier_code = CASE WHEN session_id = @session_id THEN supplier_code END,
                   @date = CASE WHEN session_id = @session_id THEN on_date END
            FROM app.booking WHERE sale_id = @sale_id;
            SET @outcome = ISNULL(@outcome, 'refused');
        END
    END
    SELECT @outcome AS outcome, @number AS booking_number, @supplier_code AS supplier_code, @date AS on_date;
END
GO
