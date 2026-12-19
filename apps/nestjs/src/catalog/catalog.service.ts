import { CACHE_MANAGER, type Cache } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  And,
  LessThanOrEqual,
  Like,
  MoreThanOrEqual,
  type FindOptionsOrder,
  type FindOptionsWhere,
  Repository,
} from 'typeorm';
import type { Environment } from '../config/environment.js';
import { formatMoney } from '../http/amounts.js';
import type { ProductQuery } from './catalog.schemas.js';
import { Category } from './category.view.js';
import { Product } from './product.view.js';

const LISTED_COLUMNS = {
  id: true,
  name: true,
  categoryId: true,
  regionId: true,
  supplier: true,
  price: true,
} as const;

const PRODUCT_ORDER: Record<ProductQuery['sort'], FindOptionsOrder<Product>> = {
  name: { name: 'ASC', id: 'ASC' },
  price: { price: 'ASC', id: 'ASC' },
  '-price': { price: 'DESC', id: 'ASC' },
};

const toListItem = (product: Product) => ({
  id: product.id,
  name: product.name,
  categoryId: product.categoryId,
  regionId: product.regionId,
  supplier: product.supplier,
  price: formatMoney(product.price),
});

const escapeLikeWildcards = (text: string) => text.replace(/[%_[]/g, '[$&]');

@Injectable()
export class CatalogService {
  private readonly cacheMilliseconds: number;

  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    config: ConfigService<Environment, true>,
  ) {
    this.cacheMilliseconds =
      config.get('CATALOG_CACHE_SECONDS', { infer: true }) * 1000;
  }

  listCategories(lang: string) {
    return this.cached(['categories', lang], async () => ({
      items: await this.categories.find({
        select: { id: true, name: true },
        where: { lang },
        order: { id: 'ASC' },
      }),
    }));
  }

  listProducts(catalogId: number, query: ProductQuery) {
    return this.cached(['products', catalogId, query], () =>
      this.loadPage(catalogId, query),
    );
  }

  findProduct(catalogId: number, id: number, lang: string) {
    return this.cached(['product', catalogId, id, lang], async () => {
      const product = await this.products.findOne({
        select: { ...LISTED_COLUMNS, description: true },
        where: { catalogId, lang, id },
      });
      return (
        product && {
          ...toListItem(product),
          description: product.description,
        }
      );
    });
  }

  private async loadPage(catalogId: number, query: ProductQuery) {
    const { page, pageSize } = query;
    const where = this.toWhere(catalogId, query);
    const total = await this.products.count({ where });
    const skip = (page - 1) * pageSize;
    const items =
      skip < total
        ? await this.products.find({
            select: LISTED_COLUMNS,
            where,
            order: PRODUCT_ORDER[query.sort],
            skip,
            take: pageSize,
          })
        : [];
    return {
      items: items.map(toListItem),
      page,
      pageSize,
      total,
    };
  }

  private toWhere(
    catalogId: number,
    { lang, category, region, minPrice, maxPrice, q }: ProductQuery,
  ): FindOptionsWhere<Product> {
    const priceBounds = [
      ...(minPrice ? [MoreThanOrEqual(minPrice)] : []),
      ...(maxPrice ? [LessThanOrEqual(maxPrice)] : []),
    ];
    return {
      catalogId,
      lang,
      ...(category && { categoryId: category }),
      ...(region && { regionId: region }),
      ...(priceBounds.length && { price: And(...priceBounds) }),
      ...(q && { name: Like(`%${escapeLikeWildcards(q)}%`) }),
    };
  }

  private cached<T>(key: unknown[], load: () => Promise<T>) {
    return this.cacheMilliseconds > 0
      ? this.cache.wrap(JSON.stringify(key), load, this.cacheMilliseconds)
      : load();
  }
}
