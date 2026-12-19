-- Base partagée, identique pour toutes les apps. Détruite et recréée à chaque génération.
USE master;
GO
EXEC sp_configure 'show advanced options', 1; RECONFIGURE;
EXEC sp_configure 'max server memory (MB)', 4096; RECONFIGURE;
GO
IF DB_ID('bench_core') IS NOT NULL
BEGIN
    ALTER DATABASE bench_core SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE bench_core;
END
GO
CREATE DATABASE bench_core;
GO
ALTER DATABASE bench_core SET RECOVERY SIMPLE;
ALTER DATABASE bench_core SET COMPATIBILITY_LEVEL = 150;
-- Comme sur une vieille base partagée : pas de lecture par versions, les lecteurs attendent les verrous.
ALTER DATABASE bench_core SET READ_COMMITTED_SNAPSHOT OFF;
ALTER DATABASE bench_core SET QUERY_STORE = ON
    (OPERATION_MODE = READ_WRITE, QUERY_CAPTURE_MODE = ALL, INTERVAL_LENGTH_MINUTES = 1, MAX_STORAGE_SIZE_MB = 300);
GO
USE bench_core;
GO
CREATE SCHEMA legacy AUTHORIZATION dbo;
GO
CREATE SCHEMA app AUTHORIZATION dbo;
GO
-- Outils du banc d'essai : état initial, mesures, vérifications. Jamais visible des API.
CREATE SCHEMA bench AUTHORIZATION dbo;
GO
