-- Tâche planifiée de la variante C, une fois par minute. Désactivée tant que la variante C n'est pas choisie.
USE msdb;
GO
IF EXISTS (SELECT 1 FROM dbo.sysjobs WHERE name = N'bench_core refresh') EXEC dbo.sp_delete_job @job_name = N'bench_core refresh';
EXEC dbo.sp_add_job @job_name = N'bench_core refresh', @enabled = 0;
EXEC dbo.sp_add_jobstep @job_name = N'bench_core refresh', @step_name = N'refresh', @subsystem = N'TSQL', @database_name = N'bench_core',
     @command = N'EXEC app.RefreshProducts; EXEC app.RefreshCodes;';
EXEC dbo.sp_add_jobschedule @job_name = N'bench_core refresh', @name = N'chaque minute', @freq_type = 4, @freq_interval = 1,
     @freq_subday_type = 4, @freq_subday_interval = 1;
EXEC dbo.sp_add_jobserver @job_name = N'bench_core refresh', @server_name = N'(local)';
GO
USE bench_core;
GO
-- Retire tout ce qu'une variante a pu ajouter.
CREATE OR ALTER PROCEDURE bench.DropVariant
AS
BEGIN
    SET NOCOUNT ON;
    EXEC msdb.dbo.sp_update_job @job_name = N'bench_core refresh', @enabled = 0;
    DECLARE @sql nvarchar(max) = N'';
    SELECT @sql += CONCAT(N'DROP INDEX ', QUOTENAME(i.name), N' ON legacy.', QUOTENAME(t.name), N';')
    FROM sys.indexes i JOIN sys.tables t ON t.object_id = i.object_id
    WHERE t.schema_id = SCHEMA_ID('legacy') AND i.name LIKE N'ix[_]bench[_]%';
    EXEC sys.sp_executesql @sql;
END
GO
