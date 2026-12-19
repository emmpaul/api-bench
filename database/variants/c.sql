-- Variante C : les vues lisent des tables remplies par une tâche planifiée chaque minute. Rien n'est ajouté aux vieilles tables.
USE bench_core;
GO
EXEC bench.DropVariant;
GO
:r /database/06-app-views.sql
EXEC app.RefreshProducts;
EXEC app.RefreshCodes @full = 1;
GO
CREATE OR ALTER VIEW app.product AS
SELECT catalog_id, lang, product_id, name, description, category_id, region_id, supplier, price FROM app.product_read;
GO
CREATE OR ALTER VIEW app.sale_code AS SELECT sale_code, sale_id, kind, batch_code FROM app.sale_code_read;
GO
CREATE OR ALTER VIEW app.card_code AS SELECT card_code, card_id FROM app.card_code_read;
GO
EXEC msdb.dbo.sp_update_job @job_name = N'bench_core refresh', @enabled = 1;
GO
