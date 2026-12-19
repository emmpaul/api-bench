-- Rafraîchissement de la variante C. N'écrit que les différences : les lecteurs ne sont pas bloqués longtemps.
USE bench_core;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE app.RefreshProducts
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @start datetime2(3) = SYSUTCDATETIME(), @cpu int = (SELECT cpu_time FROM sys.dm_exec_requests WHERE session_id = @@SPID), @changed int;
    -- Le prix se calcule une fois par produit, pas une fois par catalogue et par langue.
    SELECT product_id, legacy.fn_price(product_id) AS price INTO #price FROM legacy.product WHERE is_active = 'Y';
    SELECT cc.catalog_id, t.lang, p.product_id, t.name, t.description, p.category_id, p.region_id, s.name AS supplier, x.price
    INTO #new
    FROM legacy.product p JOIN #price x ON x.product_id = p.product_id
    JOIN legacy.catalog_category cc ON cc.category_id = p.category_id
    JOIN legacy.supplier s ON s.supplier_id = p.supplier_id
    CROSS APPLY (VALUES (CAST(N'fr' AS nchar(2)), p.name_fr, p.desc_fr), (CAST(N'en' AS nchar(2)), p.name_en, p.desc_en)) t(lang, name, description);
    CREATE UNIQUE CLUSTERED INDEX ix_new ON #new (catalog_id, lang, product_id);
    BEGIN TRAN;
    DELETE r FROM app.product_read r WHERE NOT EXISTS (
        SELECT 1 FROM #new n WHERE n.catalog_id = r.catalog_id AND n.lang = r.lang AND n.product_id = r.product_id);
    SET @changed = @@ROWCOUNT;
    UPDATE r SET name = n.name, description = n.description, category_id = n.category_id, region_id = n.region_id, supplier = n.supplier, price = n.price
    FROM app.product_read r JOIN #new n ON n.catalog_id = r.catalog_id AND n.lang = r.lang AND n.product_id = r.product_id
    WHERE EXISTS (SELECT r.name, r.description, r.category_id, r.region_id, r.supplier, r.price
                  EXCEPT SELECT n.name, n.description, n.category_id, n.region_id, n.supplier, n.price);
    SET @changed += @@ROWCOUNT;
    INSERT app.product_read (catalog_id, lang, product_id, name, description, category_id, region_id, supplier, price)
    SELECT n.catalog_id, n.lang, n.product_id, n.name, n.description, n.category_id, n.region_id, n.supplier, n.price FROM #new n
    WHERE NOT EXISTS (SELECT 1 FROM app.product_read r WHERE r.catalog_id = n.catalog_id AND r.lang = n.lang AND r.product_id = n.product_id);
    SET @changed += @@ROWCOUNT;
    COMMIT;
    INSERT app.refresh_log (source, started_at, finished_at, cpu_ms, changed)
    SELECT 'product', @start, SYSUTCDATETIME(), cpu_time - @cpu, @changed FROM sys.dm_exec_requests WHERE session_id = @@SPID;
END
GO
-- Les ventes et les cartes ne font que s'ajouter : seules les nouvelles sont copiées.
-- @full = 1 refait tout, pour rattraper un code corrigé ou supprimé à la main.
CREATE OR ALTER PROCEDURE app.RefreshCodes @full bit = 0
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    DECLARE @start datetime2(3) = SYSUTCDATETIME(), @cpu int = (SELECT cpu_time FROM sys.dm_exec_requests WHERE session_id = @@SPID), @changed int;
    BEGIN TRAN;
    IF @full = 1 BEGIN TRUNCATE TABLE app.sale_code_read; TRUNCATE TABLE app.card_code_read; END
    DECLARE @sale int, @card int;
    SELECT @sale = ISNULL(MAX(last_sale_id), 0), @card = ISNULL(MAX(last_card_id), 0) FROM app.refresh_watermark WHERE @full = 0;
    INSERT app.sale_code_read WITH (TABLOCK) (sale_code, sale_id, kind, batch_code)
    SELECT sale_code, sale_id, kind, batch_code FROM legacy.sale_registry WHERE sale_id > @sale AND sale_code IS NOT NULL AND kind IS NOT NULL;
    SET @changed = @@ROWCOUNT;
    INSERT app.card_code_read WITH (TABLOCK) (card_code, card_id)
    SELECT card_code, card_id FROM legacy.card WHERE card_id > @card AND card_code IS NOT NULL;
    SET @changed += @@ROWCOUNT;
    UPDATE app.refresh_watermark SET last_sale_id = ISNULL((SELECT MAX(sale_id) FROM legacy.sale_registry), 0),
                                     last_card_id = ISNULL((SELECT MAX(card_id) FROM legacy.card), 0);
    COMMIT;
    INSERT app.refresh_log (source, started_at, finished_at, cpu_ms, changed)
    SELECT CASE @full WHEN 1 THEN 'codes_full' ELSE 'codes' END, @start, SYSUTCDATETIME(), cpu_time - @cpu, @changed
    FROM sys.dm_exec_requests WHERE session_id = @@SPID;
END
GO
CREATE TABLE app.refresh_watermark (last_sale_id int NOT NULL, last_card_id int NOT NULL);
INSERT app.refresh_watermark VALUES (0, 0);
GO
