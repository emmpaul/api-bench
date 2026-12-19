-- Mesure des variantes sans API : chaque appel est chronométré dans le serveur.
USE bench_core;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE TABLE bench.sql_sample (
    sample_id int IDENTITY(1,1) PRIMARY KEY, variant varchar(10) NOT NULL, workload varchar(30) NOT NULL, clients int NOT NULL,
    elapsed_us bigint NOT NULL, cpu_ms int NOT NULL, finished_at datetime2(3) NOT NULL, error_number int NULL
);
GO
-- Répète une charge jusqu'à @seconds ou @max_calls. Les paramètres changent à chaque appel ; leur tirage n'est pas chronométré.
CREATE OR ALTER PROCEDURE bench.RunWorkload
    @variant varchar(10), @workload varchar(30), @clients int, @seconds int, @max_calls int
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @stop datetime2(3) = DATEADD(second, @seconds, SYSUTCDATETIME()), @i int = 0, @start datetime2(7), @elapsed bigint,
            @cpu int, @cpu_after int, @error int, @r int, @code varchar(20), @client varchar(64), @token varchar(64), @catalog int, @category int,
            @q nvarchar(60), @page int, @product int;
    -- Les requêtes du catalogue sont celles que les API enverront par leur ORM.
    DECLARE @params nvarchar(200) = N'@catalog int, @lang nchar(2), @category int, @q nvarchar(60), @skip int, @min decimal(12,2), @max decimal(12,2), @id int';
    DECLARE @sql nvarchar(max) = CASE @workload
        WHEN 'list_name' THEN N'SELECT product_id, name, category_id, region_id, supplier, price FROM app.product WHERE catalog_id = @catalog AND lang = @lang ORDER BY name, product_id OFFSET @skip ROWS FETCH NEXT 24 ROWS ONLY'
        WHEN 'list_category' THEN N'SELECT product_id, name, category_id, region_id, supplier, price FROM app.product WHERE catalog_id = @catalog AND lang = @lang AND category_id = @category ORDER BY name, product_id OFFSET @skip ROWS FETCH NEXT 24 ROWS ONLY'
        WHEN 'list_price' THEN N'SELECT product_id, name, category_id, region_id, supplier, price FROM app.product WHERE catalog_id = @catalog AND lang = @lang AND price BETWEEN @min AND @max ORDER BY price, product_id OFFSET @skip ROWS FETCH NEXT 24 ROWS ONLY'
        WHEN 'search' THEN N'SELECT product_id, name, category_id, region_id, supplier, price FROM app.product WHERE catalog_id = @catalog AND lang = @lang AND name LIKE @q ORDER BY name, product_id OFFSET @skip ROWS FETCH NEXT 24 ROWS ONLY'
        WHEN 'count' THEN N'SELECT COUNT(*) FROM app.product WHERE catalog_id = @catalog AND lang = @lang'
        WHEN 'detail' THEN N'SELECT product_id, name, description, category_id, region_id, supplier, price FROM app.product WHERE catalog_id = @catalog AND lang = @lang AND product_id = @id' END;
    WHILE @i < @max_calls AND SYSUTCDATETIME() < @stop
    BEGIN
        SELECT @i += 1, @error = NULL, @r = ABS(CHECKSUM(NEWID())) % 1000000, @client = CAST(NEWID() AS varchar(64));
        SELECT @catalog = 1 + @r % 4, @category = 1 + @r % 2, @page = 24 * (@r % 5), @product = 1 + @r % 12,
               @q = CASE @r % 3 WHEN 0 THEN N'%moderne%' WHEN 1 THEN N'%Lampe%' ELSE N'%compacte%' END;
        IF @workload = 'enter_card' SELECT @code = card_code FROM bench.card_pool WHERE n = 1000 + @r % 40000;
        IF @workload = 'enter_unknown' SET @code = CONCAT('X', @r, @i);
        IF @workload = 'book_voucher'
        BEGIN
            -- La session est créée à la main : seul BookVoucher est mesuré.
            SET @token = LOWER(CONVERT(varchar(64), CRYPT_GEN_RANDOM(32), 2));
            INSERT app.session (token_hash, kind, sale_id, catalog_id, created_at, expires_at)
            SELECT HASHBYTES('SHA2_256', @token), 'V', sale_id, catalog_id, SYSUTCDATETIME(), DATEADD(hour, 1, SYSUTCDATETIME())
            FROM bench.voucher_pool WHERE n = 1000 + @r % 59000;
        END
        SELECT @cpu = cpu_time FROM sys.dm_exec_requests WHERE session_id = @@SPID;
        SET @start = SYSUTCDATETIME();
        BEGIN TRY
            IF @sql IS NOT NULL EXEC sys.sp_executesql @sql, @params, @catalog, N'fr', @category, @q, @page, 20, 60, @product;
            ELSE IF @workload IN ('enter_card', 'enter_unknown') EXEC app.EnterCode @code, @client;
            ELSE IF @workload = 'book_voucher' EXEC app.BookVoucher @token;
        END TRY
        BEGIN CATCH
            SET @error = ERROR_NUMBER(); IF @@TRANCOUNT > 0 ROLLBACK;
        END CATCH
        SET @elapsed = DATEDIFF_BIG(microsecond, @start, SYSUTCDATETIME());
        SELECT @cpu_after = cpu_time FROM sys.dm_exec_requests WHERE session_id = @@SPID;
        INSERT bench.sql_sample (variant, workload, clients, elapsed_us, cpu_ms, finished_at, error_number)
        VALUES (@variant, @workload, @clients, @elapsed, @cpu_after - @cpu, SYSUTCDATETIME(), @error);
    END
END
GO
