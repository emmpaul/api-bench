-- Variante B : les vues de A, plus des index ordinaires (ni filtrés, ni sur une vue) sur les vieilles tables.
USE bench_core;
GO
EXEC bench.DropVariant;
GO
:r /database/06-app-views.sql
CREATE INDEX ix_bench_sale_code ON legacy.sale_registry (sale_code) INCLUDE (kind, batch_code);
CREATE INDEX ix_bench_card_code ON legacy.card (card_code);
CREATE INDEX ix_bench_product_category ON legacy.product (category_id, is_active) INCLUDE (region_id, supplier_id, name_fr, name_en);
CREATE INDEX ix_bench_promotion_product ON legacy.promotion (product_id) INCLUDE (category_id, percent_off, starts_at, ends_at);
CREATE INDEX ix_bench_promotion_category ON legacy.promotion (category_id) INCLUDE (product_id, percent_off, starts_at, ends_at);
CREATE INDEX ix_bench_supplier ON legacy.supplier (supplier_id) INCLUDE (name, markup);
CREATE INDEX ix_bench_catalog_category ON legacy.catalog_category (catalog_id, category_id);
CREATE INDEX ix_bench_batch ON legacy.batch (batch_code) INCLUDE (catalog_id, supplier_id);
CREATE INDEX ix_bench_supplier_code_status ON legacy.supplier_code (status, supplier_code_id) INCLUDE (supplier_id);
GO
