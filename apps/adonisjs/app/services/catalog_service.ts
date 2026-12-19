import Category from '#models/category'
import Product from '#models/product'
import env from '#start/env'
import type { ProductFilters } from '#validators/catalog'
import cache from '@adonisjs/cache/services/main'

const LISTED_COLUMNS = ['id', 'name', 'categoryId', 'regionId', 'supplier', 'price'] as const

const PRICE_DIRECTIONS = { 'price': 'asc', '-price': 'desc' } as const

const escapeLikeWildcards = (text: string) => text.replace(/[%_[]/g, '[$&]')

export class CatalogService {
  listCategories(lang: string) {
    return this.#cached(['categories', lang], async () => {
      const categories = await Category.query()
        .select('id', 'name')
        .where('lang', lang)
        .orderBy('id')
      return { items: categories.map((category) => category.serialize()) }
    })
  }

  listProducts(catalogId: number, filters: ProductFilters) {
    return this.#cached(['products', catalogId, filters], async () => {
      const { lang, category, region, minPrice, maxPrice, q, sort, page, pageSize } = filters
      const products = await Product.query()
        .select(...LISTED_COLUMNS)
        .where({ catalogId, lang })
        .if(category, (query) => query.where('categoryId', category!))
        .if(region, (query) => query.where('regionId', region!))
        .if(minPrice, (query) => query.where('price', '>=', minPrice!))
        .if(maxPrice, (query) => query.where('price', '<=', maxPrice!))
        .if(q, (query) => query.where('name', 'like', `%${escapeLikeWildcards(q!)}%`))
        .if(
          sort === 'name',
          (query) => query.orderBy('name'),
          (query) => query.orderBy('price', PRICE_DIRECTIONS[sort as 'price' | '-price'])
        )
        .orderBy('id')
        .paginate(page, pageSize)
      return {
        items: products.all().map((product) => product.serialize()),
        page,
        pageSize,
        total: products.total,
      }
    })
  }

  findProduct(catalogId: number, id: number, lang: string) {
    return this.#cached(['product', catalogId, id, lang], async () => {
      const product = await Product.query()
        .select(...LISTED_COLUMNS, 'description')
        .where({ catalogId, lang, id })
        .first()
      return product?.serialize() ?? null
    })
  }

  #cached<T>(key: unknown[], factory: () => Promise<T>) {
    return env.get('CATALOG_CACHE_SECONDS') > 0
      ? cache.getOrSet({ key: JSON.stringify(key), factory })
      : factory()
  }
}
