from django.db import models


class Product(models.Model):
    pk = models.CompositePrimaryKey("catalog_id", "lang", "product_id")
    catalog_id = models.IntegerField()
    lang = models.CharField(max_length=2)
    product_id = models.IntegerField()
    name = models.CharField(max_length=200)
    description = models.CharField(max_length=1000)
    category_id = models.IntegerField()
    region_id = models.IntegerField()
    supplier = models.CharField(max_length=100)
    price = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        managed = False
        db_table = "[app].[product]"


class Category(models.Model):
    pk = models.CompositePrimaryKey("lang", "category_id")
    lang = models.CharField(max_length=2)
    category_id = models.IntegerField()
    name = models.CharField(max_length=100)

    class Meta:
        managed = False
        db_table = "[app].[category]"


class TaxRate(models.Model):
    code = models.CharField(max_length=10, primary_key=True, db_column="tax_code")
    rate = models.DecimalField(max_digits=9, decimal_places=5)
    position = models.IntegerField()

    class Meta:
        managed = False
        db_table = "[app].[tax_rate]"
