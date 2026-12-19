-- Vieilles tables : clé primaire sur les grosses seulement, aucune clé étrangère, aucun index secondaire.
USE bench_core;
GO
CREATE TABLE legacy.sale_registry (
    sale_id     int IDENTITY(1,1) NOT NULL CONSTRAINT pk_sale_registry PRIMARY KEY CLUSTERED,
    sale_code   varchar(20)   NULL,      -- doublons possibles, rien ne l'empêche
    kind        char(1)       NULL,      -- C carte, V bon
    batch_code  varchar(10)   NULL,
    store_code  char(6)       NULL,
    sold_at     datetime      NULL,
    valid_until datetime      NULL,
    amount      decimal(12,2) NULL,
    status      char(1)       NULL,      -- A actif, U utilisé, X annulé
    pos_ref     varchar(30)   NULL,
    note        varchar(100)  NULL
);
CREATE TABLE legacy.card (
    card_id     int IDENTITY(1,1) NOT NULL CONSTRAINT pk_card PRIMARY KEY CLUSTERED,
    card_code   varchar(20)   NULL,
    batch_code  varchar(10)   NULL,
    balance     decimal(12,2) NULL,
    status      char(1)       NULL,      -- A active, I inactive, X fermée
    issued_at   datetime      NULL,
    valid_until datetime      NULL,
    updated_at  datetime      NULL,
    note        varchar(60)   NULL
);
CREATE TABLE legacy.card_movement (
    movement_id int IDENTITY(1,1) NOT NULL CONSTRAINT pk_card_movement PRIMARY KEY CLUSTERED,
    card_id     int           NULL,
    amount      decimal(12,2) NULL,      -- positif : débit ; négatif : remise du solde
    source      varchar(5)    NULL,      -- WEB ou TILL
    reference   varchar(30)   NULL,
    created_at  datetime      NULL
);
CREATE TABLE legacy.batch (
    batch_code  varchar(10)   NULL,
    catalog_id  int           NULL,
    supplier_id int           NULL,      -- fournisseur imposé pour les codes ; NULL : n'importe lequel
    label       varchar(50)   NULL
);
CREATE TABLE legacy.catalog_category (
    catalog_id  int NULL,
    category_id int NULL
);
CREATE TABLE legacy.category (
    category_id int NULL,
    name_fr     nvarchar(100) NULL,
    name_en     nvarchar(100) NULL
);
CREATE TABLE legacy.region (
    region_id   int NULL,
    name        nvarchar(100) NULL
);
CREATE TABLE legacy.supplier (
    supplier_id int NULL,
    name        nvarchar(100) NULL,
    markup      decimal(5,2)  NULL       -- pourcentage ajouté au prix de base
);
CREATE TABLE legacy.product (
    product_id  int NOT NULL CONSTRAINT pk_product PRIMARY KEY CLUSTERED,
    supplier_id int NULL,
    category_id int NULL,
    region_id   int NULL,
    name_fr     nvarchar(200)  NULL,
    name_en     nvarchar(200)  NULL,
    desc_fr     nvarchar(1000) NULL,
    desc_en     nvarchar(1000) NULL,
    base_price  decimal(12,2)  NULL,
    is_active   char(1)        NULL,
    updated_at  datetime       NULL
);
CREATE TABLE legacy.promotion (
    promotion_id int NULL,
    product_id   int NULL,
    category_id  int NULL,
    percent_off  decimal(5,2) NULL,
    starts_at    datetime NULL,
    ends_at      datetime NULL
);
CREATE TABLE legacy.tax (
    tax_code varchar(10)  NULL,
    rate     decimal(9,5) NULL,
    position int          NULL
);
CREATE TABLE legacy.orders (
    order_id      int IDENTITY(1,1) NOT NULL CONSTRAINT pk_orders PRIMARY KEY CLUSTERED,
    order_number  varchar(20)   NULL,
    card_id       int           NULL,
    ordered_at    datetime      NULL,
    subtotal      decimal(12,2) NULL,
    tax_total     decimal(12,2) NULL,
    total         decimal(12,2) NULL,
    gift_amount   decimal(12,2) NULL,
    credit_amount decimal(12,2) NULL,
    charge_ref    varchar(64)   NULL,
    channel       varchar(10)   NULL,
    status        char(1)       NULL
);
CREATE TABLE legacy.order_line (
    order_line_id int IDENTITY(1,1) NOT NULL CONSTRAINT pk_order_line PRIMARY KEY CLUSTERED,
    order_id      int           NULL,
    product_id    int           NULL,
    quantity      int           NULL,
    unit_price    decimal(12,2) NULL,
    line_total    decimal(12,2) NULL
);
CREATE TABLE legacy.supplier_code (
    supplier_code_id int IDENTITY(1,1) NOT NULL CONSTRAINT pk_supplier_code PRIMARY KEY CLUSTERED,
    supplier_id      int          NULL,
    code             varchar(30)  NULL,
    status           char(1)      NULL,  -- F libre, U remis
    booking_number   varchar(20)  NULL,
    assigned_at      datetime     NULL
);
GO
