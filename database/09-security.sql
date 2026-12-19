-- Compte restreint des API : lire trois vues, exécuter les procédures de la porte, rien d'autre.
USE master;
GO
IF SUSER_ID('bench_api') IS NULL
    CREATE LOGIN bench_api WITH PASSWORD = 'ApiBench_Api1', DEFAULT_DATABASE = master, CHECK_POLICY = OFF;
GO
USE bench_core;
GO
CREATE USER bench_api FOR LOGIN bench_api;
CREATE ROLE api_role AUTHORIZATION dbo;
ALTER ROLE api_role ADD MEMBER bench_api;
GRANT SELECT ON app.product TO api_role;
GRANT SELECT ON app.category TO api_role;
GRANT SELECT ON app.tax_rate TO api_role;
GRANT EXECUTE ON app.EnterCode TO api_role;
GRANT EXECUTE ON app.GetBalance TO api_role;
GRANT EXECUTE ON app.SaveCart TO api_role;
GRANT EXECUTE ON app.HoldOrder TO api_role;
GRANT EXECUTE ON app.ConfirmOrder TO api_role;
GRANT EXECUTE ON app.ReleaseOrder TO api_role;
GRANT EXECUTE ON app.ListOpenOrders TO api_role;
GRANT EXECUTE ON app.LockOrder TO api_role;
GRANT EXECUTE ON app.FinishLockedOrder TO api_role;
GRANT EXECUTE ON app.GetReceipt TO api_role;
GRANT EXECUTE ON app.BookVoucher TO api_role;
GO
