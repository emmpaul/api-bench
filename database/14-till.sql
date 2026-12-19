-- Caisse externe simulée : débite les mêmes cartes que le portail, sans passer par lui.
USE bench_core;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE bench.RunTill @run varchar(40), @seconds int, @cards int
AS
BEGIN
    SET NOCOUNT ON;
    SET LOCK_TIMEOUT 5000;      -- une vraie caisse abandonne : le client attend devant
    DECLARE @stop datetime2(3) = DATEADD(second, @seconds, SYSUTCDATETIME()), @start datetime2(7), @card_id int, @error int, @reference varchar(30);
    WHILE SYSUTCDATETIME() < @stop
    BEGIN
        SELECT @error = NULL, @reference = CONCAT('TILL-', ABS(CHECKSUM(NEWID()))), @card_id = card_id
        FROM bench.card_pool WHERE n = 1001 + ABS(CHECKSUM(NEWID())) % @cards;
        SET @start = SYSUTCDATETIME();
        BEGIN TRY
            EXEC legacy.TillDebit @card_id, 1.25, @reference;
        END TRY
        BEGIN CATCH
            SET @error = ERROR_NUMBER();            -- 1222 : attente trop longue ; 1205 : interblocage
            IF @@TRANCOUNT > 0 ROLLBACK;
        END CATCH
        INSERT bench.till_sample (run, started_at, elapsed_ms, error_number)
        VALUES (@run, @start, DATEDIFF(millisecond, @start, SYSUTCDATETIME()), @error);
        WAITFOR DELAY '00:00:00.100';
    END
END
GO
