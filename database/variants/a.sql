-- Variante A : vues simples sur les vieilles tables, sans index ajouté.
USE bench_core;
GO
EXEC bench.DropVariant;
GO
:r /database/06-app-views.sql
