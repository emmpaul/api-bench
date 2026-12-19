import re

from rest_framework import serializers

from portal.fields import (
    SQL_INT_MAX,
    IsoDateTextField,
    QueryIntegerField,
    QueryPriceField,
    StrictCharField,
    StrictIntegerField,
)

LANGUAGES = ("fr", "en")
MAX_CART_LINES = 50


class LangQuerySerializer(serializers.Serializer):
    lang = serializers.ChoiceField(LANGUAGES, default="fr")


class ProductQuerySerializer(LangQuerySerializer):
    id = QueryIntegerField(min_value=1, max_value=SQL_INT_MAX)


class ProductListQuerySerializer(LangQuerySerializer):
    category = QueryIntegerField(min_value=1, max_value=SQL_INT_MAX, required=False)
    region = QueryIntegerField(min_value=1, max_value=SQL_INT_MAX, required=False)
    minPrice = QueryPriceField(required=False)
    maxPrice = QueryPriceField(required=False)
    q = StrictCharField(max_length=50, required=False)
    sort = serializers.ChoiceField(("name", "price", "-price"), default="name")
    page = QueryIntegerField(min_value=1, max_value=SQL_INT_MAX, default=1)
    pageSize = QueryIntegerField(min_value=1, max_value=100, default=24)


class SessionRequestSerializer(serializers.Serializer):
    code = StrictCharField(max_length=40)
    date = IsoDateTextField(allow_null=True, default=None)


class CartLineRequestSerializer(serializers.Serializer):
    productId = StrictIntegerField(min_value=1, max_value=SQL_INT_MAX)
    quantity = StrictIntegerField(min_value=1, max_value=99)


class CartRequestSerializer(serializers.Serializer):
    lines = CartLineRequestSerializer(many=True, max_length=MAX_CART_LINES)

    def validate_lines(self, lines):
        if len({line["productId"] for line in lines}) != len(lines):
            raise serializers.ValidationError("Un produit est répété.")
        return lines


class CheckoutRequestSerializer(serializers.Serializer):
    attemptKey = StrictCharField()
    paymentToken = StrictCharField(max_length=64)

    def validate_attemptKey(self, attempt_key):
        if not re.fullmatch(r"[A-Za-z0-9_-]{8,64}", attempt_key):
            raise serializers.ValidationError("Clé mal formée.")
        return attempt_key


class BookingRequestSerializer(serializers.Serializer):
    date = IsoDateTextField(allow_null=True, default=None)


class MoneyField(serializers.DecimalField):
    def __init__(self, **kwargs):
        super().__init__(max_digits=12, decimal_places=2, **kwargs)


class SessionSerializer(serializers.Serializer):
    token = serializers.CharField()
    kind = serializers.CharField()
    balance = MoneyField()
    expiresAt = serializers.DateTimeField(source="expires_at")


class CategorySerializer(serializers.Serializer):
    id = serializers.IntegerField(source="category_id")
    name = serializers.CharField()


class ProductSerializer(serializers.Serializer):
    id = serializers.IntegerField(source="product_id")
    name = serializers.CharField()
    categoryId = serializers.IntegerField(source="category_id")
    regionId = serializers.IntegerField(source="region_id")
    supplier = serializers.CharField()
    price = MoneyField()


class ProductDetailSerializer(ProductSerializer):
    description = serializers.CharField()


class TaxSerializer(serializers.Serializer):
    code = serializers.CharField()
    rate = serializers.DecimalField(max_digits=9, decimal_places=5)
    amount = MoneyField()


class OrderLineSerializer(serializers.Serializer):
    productId = serializers.IntegerField(source="product_id")
    quantity = serializers.IntegerField()
    unitPrice = MoneyField(source="unit_price")
    lineTotal = MoneyField(source="line_total")


class CartLineSerializer(OrderLineSerializer):
    name = serializers.CharField()


class AmountsSerializer(serializers.Serializer):
    subtotal = MoneyField()
    taxes = TaxSerializer(many=True)
    total = MoneyField()
    giftAmount = MoneyField(source="gift_amount")
    creditAmount = MoneyField(source="credit_amount")


class CartSerializer(AmountsSerializer):
    lines = CartLineSerializer(many=True)
    balance = MoneyField()


class OrderSerializer(AmountsSerializer):
    number = serializers.CharField(source="order_number")
    status = serializers.CharField()
    lines = OrderLineSerializer(many=True)


class BookingSerializer(serializers.Serializer):
    number = serializers.CharField(source="booking_number")
    supplierCode = serializers.CharField(source="supplier_code")
    date = serializers.DateField(source="on_date")
