import { Column, ViewEntity } from 'typeorm';

@ViewEntity({ schema: 'app', name: 'category', synchronize: false })
export class Category {
  @Column({ type: 'nchar', length: 2 })
  lang: string;

  @Column({ name: 'category_id', type: 'int' })
  id: number;

  @Column({ type: 'nvarchar', length: 100 })
  name: string;
}
