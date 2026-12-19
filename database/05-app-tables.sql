-- Tables d'état du portail. Elles nous appartiennent : contraintes et index y sont permis.
USE bench_core;
GO
CREATE SEQUENCE app.order_seq AS int START WITH 1 CACHE 1000;
CREATE SEQUENCE app.booking_seq AS int START WITH 1 CACHE 1000;
GO
CREATE TABLE app.session (
    session_id bigint IDENTITY(1,1) NOT NULL CONSTRAINT pk_session PRIMARY KEY,
    token_hash binary(32)   NOT NULL CONSTRAINT uq_session_token UNIQUE,
    kind       char(1)      NOT NULL,
    sale_id    int          NOT NULL,
    card_id    int          NULL,
    catalog_id int          NOT NULL,
    created_at datetime2(3) NOT NULL,
    expires_at datetime2(3) NOT NULL
);
CREATE TABLE app.code_attempt (
    attempt_id   bigint IDENTITY(1,1) NOT NULL CONSTRAINT pk_code_attempt PRIMARY KEY,
    client_key   varchar(64)  NOT NULL,
    code_hash    binary(32)   NOT NULL,
    attempted_at datetime2(3) NOT NULL,
    failed       bit          NOT NULL,
    INDEX ix_attempt_client (client_key, attempted_at) INCLUDE (failed),
    INDEX ix_attempt_code (code_hash, attempted_at) INCLUDE (failed)
);
CREATE TABLE app.cart_line (
    session_id bigint NOT NULL,
    product_id int    NOT NULL,
    quantity   int    NOT NULL CONSTRAINT ck_cart_quantity CHECK (quantity BETWEEN 1 AND 99),
    CONSTRAINT pk_cart_line PRIMARY KEY (session_id, product_id)
);
CREATE TABLE app.open_order (
    order_number  varchar(20)   NOT NULL CONSTRAINT pk_open_order PRIMARY KEY,
    session_id    bigint        NOT NULL,
    attempt_key   varchar(64)   NOT NULL,
    card_id       int           NOT NULL,
    mode          varchar(4)    NOT NULL,   -- hold ou lock
    status        varchar(10)   NOT NULL,   -- pending, confirmed, declined
    subtotal      decimal(12,2) NOT NULL,
    tax1_code     varchar(10)   NOT NULL, tax1_rate decimal(9,5) NOT NULL, tax1_amount decimal(12,2) NOT NULL,
    tax2_code     varchar(10)   NOT NULL, tax2_rate decimal(9,5) NOT NULL, tax2_amount decimal(12,2) NOT NULL,
    total         decimal(12,2) NOT NULL,
    gift_amount   decimal(12,2) NOT NULL,
    credit_amount decimal(12,2) NOT NULL,
    charge_id     varchar(64)   NULL,
    created_at    datetime2(3)  NOT NULL,
    resolved_at   datetime2(3)  NULL,
    claimed_until datetime2(3)  NULL,
    CONSTRAINT uq_open_order_attempt UNIQUE (session_id, attempt_key),
    INDEX ix_open_order_status (status, created_at)
);
CREATE TABLE app.open_order_line (
    order_number varchar(20)   NOT NULL,
    product_id   int           NOT NULL,
    quantity     int           NOT NULL,
    unit_price   decimal(12,2) NOT NULL,
    line_total   decimal(12,2) NOT NULL,
    CONSTRAINT pk_open_order_line PRIMARY KEY (order_number, product_id)
);
CREATE TABLE app.booking (
    booking_number   varchar(20)  NOT NULL CONSTRAINT pk_booking PRIMARY KEY,
    sale_id          int          NOT NULL CONSTRAINT uq_booking_sale UNIQUE,
    session_id       bigint       NOT NULL,
    supplier_code_id int          NOT NULL CONSTRAINT uq_booking_code UNIQUE,
    supplier_code    varchar(30)  NOT NULL,
    on_date          date         NULL,
    created_at       datetime2(3) NOT NULL
);
GO
-- Tables de lecture de la variante C. Remplies seulement quand elle est active.
CREATE TABLE app.product_read (
    catalog_id  int            NOT NULL,
    lang        nchar(2)       NOT NULL,
    product_id  int            NOT NULL,
    name        nvarchar(200)  NOT NULL,
    description nvarchar(1000) NULL,
    category_id int            NOT NULL,
    region_id   int            NOT NULL,
    supplier    nvarchar(100)  NULL,
    price       decimal(12,2)  NOT NULL,
    CONSTRAINT pk_product_read PRIMARY KEY (catalog_id, lang, product_id),
    INDEX ix_product_read_name (catalog_id, lang, name, product_id),
    INDEX ix_product_read_price (catalog_id, lang, price, product_id),
    INDEX ix_product_read_category (catalog_id, lang, category_id, name)
);
CREATE TABLE app.sale_code_read (
    sale_code  varchar(20) NOT NULL,
    sale_id    int         NOT NULL,
    kind       char(1)     NOT NULL,
    batch_code varchar(10) NULL,
    CONSTRAINT pk_sale_code_read PRIMARY KEY (sale_code, sale_id)
);
CREATE TABLE app.card_code_read (
    card_code varchar(20) NOT NULL,
    card_id   int         NOT NULL,
    CONSTRAINT pk_card_code_read PRIMARY KEY (card_code, card_id)
);
CREATE TABLE app.refresh_log (
    refresh_id  int IDENTITY(1,1) NOT NULL CONSTRAINT pk_refresh_log PRIMARY KEY,
    source      varchar(20)  NOT NULL,      -- product, codes ou codes_full
    started_at  datetime2(3) NOT NULL,
    finished_at datetime2(3) NOT NULL,
    cpu_ms      int          NOT NULL,
    changed     int          NOT NULL
);
GO
