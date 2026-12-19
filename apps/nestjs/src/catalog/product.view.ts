import type Big from 'big.js';
import { Column, ViewEntity } from 'typeorm';

@ViewEntity({ schema: 'app', name: 'product', synchronize: false })
export class Product {
  @Column({ name: 'catalog_id', type: 'int' })
  catalogId: number;

  @Column({ type: 'nchar', length: 2 })
  lang: string;

  @Column({ name: 'product_id', type: 'int' })
  id: number;

  @Column({ type: 'nvarchar', length: 200 })
  name: string;

  @Column({ type: 'nvarchar', length: 1000 })
  description: string;

  @Column({ name: 'category_id', type: 'int' })
  categoryId: number;

  @Column({ name: 'region_id', type: 'int' })
  regionId: number;

  @Column({ type: 'nvarchar', length: 100 })
  supplier: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  price: Big;
}
