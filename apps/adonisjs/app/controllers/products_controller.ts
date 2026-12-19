import { ApiException } from '#exceptions/api_exception'
import { CatalogService } from '#services/catalog_service'
import { productFiltersValidator, productValidator } from '#validators/catalog'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ProductsController {
  constructor(private catalog: CatalogService) {}

  async index({ request, customerSession }: HttpContext) {
    const filters = await request.validateUsing(productFiltersValidator, { data: request.qs() })
    return this.catalog.listProducts(customerSession.catalogId, filters)
  }

  async show({ request, customerSession }: HttpContext) {
    const { id, lang } = await request.validateUsing(productValidator, {
      data: { id: request.param('id'), lang: request.qs().lang },
    })
    const product = await this.catalog.findProduct(customerSession.catalogId, id, lang)
    if (!product) {
      throw new ApiException('product_not_found')
    }
    return product
  }
}
