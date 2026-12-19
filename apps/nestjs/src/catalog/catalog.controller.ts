import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiException } from '../http/api-exception.js';
import { idInUrl } from '../http/validation.js';
import {
  CurrentSession,
  SessionGuard,
  type Session,
} from '../sessions/session.guard.js';
import {
  langQuerySchema,
  productQuerySchema,
  type LangQuery,
  type ProductQuery,
} from './catalog.schemas.js';
import { CatalogService } from './catalog.service.js';

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  listCategories(@Query({ schema: langQuerySchema }) { lang }: LangQuery) {
    return this.catalog.listCategories(lang);
  }

  @Get('products')
  @UseGuards(SessionGuard)
  listProducts(
    @CurrentSession() session: Session,
    @Query({ schema: productQuerySchema }) query: ProductQuery,
  ) {
    return this.catalog.listProducts(session.catalogId, query);
  }

  @Get('products/:id')
  @UseGuards(SessionGuard)
  async getProduct(
    @CurrentSession() session: Session,
    @Param('id', { schema: idInUrl }) id: number,
    @Query({ schema: langQuerySchema }) { lang }: LangQuery,
  ) {
    const product = await this.catalog.findProduct(session.catalogId, id, lang);
    if (!product) {
      throw new ApiException('product_not_found');
    }
    return product;
  }
}
