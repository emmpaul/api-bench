import type Big from 'big.js';
import { Column, ViewEntity } from 'typeorm';

@ViewEntity({ schema: 'app', name: 'tax_rate', synchronize: false })
export class TaxRate {
  @Column({ name: 'tax_code', type: 'nvarchar', length: 10 })
  code: string;

  @Column({ type: 'decimal', precision: 9, scale: 5 })
  rate: Big;

  @Column({ type: 'int' })
  position: number;
}
