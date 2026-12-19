import { CatalogService } from '#services/catalog_service'
import { langValidator } from '#validators/catalog'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class CategoriesController {
  constructor(private catalog: CatalogService) {}

  async index({ request }: HttpContext) {
    const { lang } = await request.validateUsing(langValidator, { data: request.qs() })
    return this.catalog.listCategories(lang)
  }
}
