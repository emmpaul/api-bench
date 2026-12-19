-- Vues de la porte. Ce fichier pose la variante A ; database/variants/ change leur source.
USE bench_core;
GO
CREATE OR ALTER VIEW app.product AS
SELECT cc.catalog_id, t.lang, p.product_id, t.name, t.description, p.category_id, p.region_id,
       s.name AS supplier, legacy.fn_price(p.product_id) AS price
FROM legacy.product p
JOIN legacy.catalog_category cc ON cc.category_id = p.category_id
JOIN legacy.supplier s ON s.supplier_id = p.supplier_id
CROSS APPLY (VALUES (CAST(N'fr' AS nchar(2)), p.name_fr, p.desc_fr), (CAST(N'en' AS nchar(2)), p.name_en, p.desc_en)) t(lang, name, description)
WHERE p.is_active = 'Y';
GO
CREATE OR ALTER VIEW app.category AS
SELECT t.lang, c.category_id, t.name
FROM legacy.category c
CROSS APPLY (VALUES (CAST(N'fr' AS nchar(2)), c.name_fr), (CAST(N'en' AS nchar(2)), c.name_en)) t(lang, name);
GO
CREATE OR ALTER VIEW app.tax_rate AS
SELECT CAST(tax_code AS nvarchar(10)) AS tax_code, rate, position FROM legacy.tax;
GO
-- Vues internes : les procédures y cherchent un code. Les API n'y ont pas droit.
-- Elles ne donnent que l'identifiant : statut, validité et solde se lisent toujours dans la vraie table.
CREATE OR ALTER VIEW app.sale_code AS
SELECT sale_code, sale_id, kind, batch_code FROM legacy.sale_registry;
GO
CREATE OR ALTER VIEW app.card_code AS
SELECT card_code, card_id FROM legacy.card;
GO
