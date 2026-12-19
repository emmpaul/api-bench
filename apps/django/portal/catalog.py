import hashlib

from django.core.cache import cache
from django.core.paginator import EmptyPage, Paginator

from portal.models import Category, Product
from portal.serializers import CategorySerializer, ProductDetailSerializer, ProductSerializer

FILTERS = {
    "category": "category_id",
    "region": "region_id",
    "minPrice": "price__gte",
    "maxPrice": "price__lte",
    "q": "name__contains",
}


def list_categories(lang):
    def load():
        categories = Category.objects.filter(lang=lang).order_by("category_id")
        return {"items": CategorySerializer(categories, many=True).data}

    return cached(("categories", lang), load)


def list_products(catalog_id, query):
    return cached(
        ("products", catalog_id, sorted(query.items())),
        lambda: load_product_page(catalog_id, query),
    )


def find_product(catalog_id, product_id, lang):
    def load():
        product = Product.objects.filter(
            catalog_id=catalog_id, lang=lang, product_id=product_id
        ).first()
        return product and ProductDetailSerializer(product).data

    return cached(("product", catalog_id, product_id, lang), load)


def load_product_page(catalog_id, query):
    filters = {lookup: query[name] for name, lookup in FILTERS.items() if name in query}
    products = (
        Product.objects.filter(catalog_id=catalog_id, lang=query["lang"], **filters)
        .order_by(query["sort"], "product_id")
        .defer("description")
    )
    paginator = Paginator(products, query["pageSize"])
    try:
        items = paginator.page(query["page"]).object_list
    except EmptyPage:
        items = []
    return {
        "items": ProductSerializer(items, many=True).data,
        "page": query["page"],
        "pageSize": query["pageSize"],
        "total": paginator.count,
    }


def cached(key, load):
    digest = hashlib.sha256(repr(key).encode()).hexdigest()
    return cache.get_or_set(digest, load)
