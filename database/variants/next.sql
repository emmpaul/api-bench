-- Question 3 : l'ancien système est remplacé par un nouveau, aux tables différentes.
-- Seule la source des vues change ; ni les API ni les procédures ne bougent.
-- Le solde, les ventes et les commandes restent dans legacy : ce sont des écritures, pas des vues.
USE bench_core;
GO
EXEC bench.DropVariant;
GO
:r /database/06-app-views.sql
IF SCHEMA_ID('nextgen') IS NULL EXEC ('CREATE SCHEMA nextgen AUTHORIZATION dbo');
GO
DROP TABLE IF EXISTS nextgen.item_text, nextgen.item_channel, nextgen.item, nextgen.vendor, nextgen.section_text, nextgen.levy, nextgen.code_index;
GO
-- Textes par langue en rangées, prix déjà calculé, canaux de vente par article, identifiants propres au nouveau système.
CREATE TABLE nextgen.vendor (vendor_key int IDENTITY(1,1) PRIMARY KEY, old_id int NOT NULL, display_name nvarchar(100) NOT NULL);
CREATE TABLE nextgen.item (
    item_key int IDENTITY(5000000,1) PRIMARY KEY, public_id int NOT NULL UNIQUE, vendor_key int NOT NULL, section_id int NOT NULL,
    area_id int NOT NULL, current_price decimal(12,2) NOT NULL);
CREATE TABLE nextgen.item_text (item_key int NOT NULL, lang nchar(2) NOT NULL, title nvarchar(200) NOT NULL, body nvarchar(1000) NULL, PRIMARY KEY (item_key, lang));
CREATE TABLE nextgen.item_channel (channel_id int NOT NULL, item_key int NOT NULL, PRIMARY KEY (channel_id, item_key));
CREATE TABLE nextgen.section_text (section_id int NOT NULL, lang nchar(2) NOT NULL, title nvarchar(100) NOT NULL, PRIMARY KEY (section_id, lang));
CREATE TABLE nextgen.levy (levy_code nvarchar(10) NOT NULL PRIMARY KEY, per_hundred decimal(9,3) NOT NULL, apply_order int NOT NULL);
CREATE TABLE nextgen.code_index (code varchar(20) NOT NULL, origin char(1) NOT NULL, ref_id int NOT NULL, kind char(1) NOT NULL, lot varchar(10) NULL,
    PRIMARY KEY (origin, code, ref_id));
GO
INSERT nextgen.vendor (old_id, display_name) SELECT supplier_id, name FROM legacy.supplier ORDER BY supplier_id;
INSERT nextgen.item (public_id, vendor_key, section_id, area_id, current_price)
SELECT p.product_id, v.vendor_key, p.category_id, p.region_id, legacy.fn_price(p.product_id)
FROM legacy.product p JOIN nextgen.vendor v ON v.old_id = p.supplier_id WHERE p.is_active = 'Y';
INSERT nextgen.item_text
SELECT i.item_key, t.lang, t.title, t.body FROM nextgen.item i JOIN legacy.product p ON p.product_id = i.public_id
CROSS APPLY (VALUES (N'fr', p.name_fr, p.desc_fr), (N'en', p.name_en, p.desc_en)) t(lang, title, body);
INSERT nextgen.item_channel SELECT c.catalog_id, i.item_key FROM nextgen.item i JOIN legacy.catalog_category c ON c.category_id = i.section_id;
INSERT nextgen.section_text SELECT category_id, t.lang, t.title FROM legacy.category CROSS APPLY (VALUES (N'fr', name_fr), (N'en', name_en)) t(lang, title);
INSERT nextgen.levy SELECT tax_code, rate * 100, position FROM legacy.tax;
INSERT nextgen.code_index WITH (TABLOCK) SELECT sale_code, 'S', sale_id, kind, batch_code FROM legacy.sale_registry WHERE sale_code IS NOT NULL;
INSERT nextgen.code_index SELECT card_code, 'C', card_id, 'C', NULL FROM legacy.card WHERE card_code IS NOT NULL;
GO
CREATE OR ALTER VIEW app.product AS
SELECT h.channel_id AS catalog_id, t.lang, i.public_id AS product_id, t.title AS name, t.body AS description, i.section_id AS category_id,
       i.area_id AS region_id, v.display_name AS supplier, i.current_price AS price
FROM nextgen.item i JOIN nextgen.item_channel h ON h.item_key = i.item_key
JOIN nextgen.item_text t ON t.item_key = i.item_key JOIN nextgen.vendor v ON v.vendor_key = i.vendor_key;
GO
CREATE OR ALTER VIEW app.category AS SELECT lang, section_id AS category_id, title AS name FROM nextgen.section_text;
GO
CREATE OR ALTER VIEW app.tax_rate AS SELECT levy_code AS tax_code, CAST(per_hundred / 100 AS decimal(9,5)) AS rate, apply_order AS position FROM nextgen.levy;
GO
CREATE OR ALTER VIEW app.sale_code AS SELECT code AS sale_code, ref_id AS sale_id, kind, lot AS batch_code FROM nextgen.code_index WHERE origin = 'S';
GO
CREATE OR ALTER VIEW app.card_code AS SELECT code AS card_code, ref_id AS card_id FROM nextgen.code_index WHERE origin = 'C';
GO
