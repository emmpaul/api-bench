import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createKeyv } from 'cacheable';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { Category } from './category.view.js';
import { Product } from './product.view.js';

const MAX_CACHED_ENTRIES = 5_000;

@Module({
  imports: [
    CacheModule.register({
      stores: [createKeyv({ lruSize: MAX_CACHED_ENTRIES, useClone: false })],
    }),
    TypeOrmModule.forFeature([Product, Category]),
  ],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
