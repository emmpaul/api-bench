-- Programmes de l'ancien système. Les API n'y ont aucun droit.
USE bench_core;
GO
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO
-- Prix courant d'un produit : prix de base, majoration du fournisseur, meilleure promotion du jour.
-- GETDATE() empêche SQL Server de l'intégrer à la requête (scalar UDF inlining du niveau 150) :
-- elle s'exécute une fois par rangée, comme beaucoup de fonctions de cette époque.
CREATE FUNCTION legacy.fn_price (@product_id int) RETURNS decimal(12,2)
AS
BEGIN
    DECLARE @base decimal(12,2), @category_id int, @supplier_id int, @markup decimal(5,2), @off decimal(5,2);
    SELECT @base = base_price, @category_id = category_id, @supplier_id = supplier_id
    FROM legacy.product WHERE product_id = @product_id;
    SELECT @markup = markup FROM legacy.supplier WHERE supplier_id = @supplier_id;
    SELECT @off = MAX(percent_off) FROM legacy.promotion
    WHERE (product_id = @product_id OR category_id = @category_id) AND GETDATE() BETWEEN starts_at AND ends_at;
    RETURN ROUND(@base * (1 + ISNULL(@markup, 0) / 100.0) * (1 - ISNULL(@off, 0) / 100.0), 2);
END
GO
-- Débit fait par la caisse externe : elle ne connaît que la table des cartes.
CREATE PROCEDURE legacy.TillDebit @card_id int, @amount decimal(12,2), @reference varchar(30)
AS
BEGIN
    SET NOCOUNT, XACT_ABORT ON;
    BEGIN TRAN;
    UPDATE legacy.card SET balance = balance - @amount, updated_at = GETDATE()
    WHERE card_id = @card_id AND status = 'A' AND balance >= @amount;
    IF @@ROWCOUNT = 1
        INSERT legacy.card_movement (card_id, amount, source, reference, created_at)
        VALUES (@card_id, @amount, 'TILL', @reference, GETDATE());
    COMMIT;
END
GO
-- Compilée avec QUOTED_IDENTIFIER OFF, réglage mémorisé avec la procédure. SQL Server refuse alors toute
-- écriture dans une table qui porte un index filtré ou qui alimente une vue indexée (erreur 1934).
SET QUOTED_IDENTIFIER OFF;
GO
CREATE PROCEDURE legacy.UpdateProductPrice @product_id int, @base_price decimal(12,2)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE legacy.product SET base_price = @base_price, updated_at = GETDATE()
    WHERE product_id = @product_id AND is_active <> "X";
END
GO
SET QUOTED_IDENTIFIER ON;
GO
