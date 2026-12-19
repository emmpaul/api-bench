import json

from portal import procedures
from portal.errors import ProductUnavailable, refusal
from portal.models import Product, TaxRate
from portal.pricing import CartLine, price_cart


def replace_cart(session, requested_lines):
    saved = procedures.call_single(
        "SaveCart", token=session.token, lines=json.dumps(requested_lines)
    )
    if saved["outcome"] != "ok":
        raise refusal(saved["outcome"])
    lines = read_lines(session.catalog_id, requested_lines)
    if len(lines) != len(requested_lines):
        raise ProductUnavailable
    rates = TaxRate.objects.order_by("position").values_list("code", "rate")
    return price_cart(lines, rates, session.balance)


def read_lines(catalog_id, requested_lines):
    quantities = {line["productId"]: line["quantity"] for line in requested_lines}
    products = (
        Product.objects.filter(catalog_id=catalog_id, lang="fr", product_id__in=quantities)
        .order_by("product_id")
        .values_list("product_id", "name", "price")
    )
    return [
        CartLine(product_id, name, quantities[product_id], price)
        for product_id, name, price in products
    ]
