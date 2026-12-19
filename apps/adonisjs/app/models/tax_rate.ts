import { type DriverDecimal, exactDecimal } from '#services/money'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import type Big from 'big.js'

export default class TaxRate extends BaseModel {
  static table = 'app.tax_rate'

  @column({ columnName: 'tax_code', isPrimary: true })
  declare code: string

  @column({ consume: (value: DriverDecimal) => exactDecimal(value) })
  declare rate: Big

  @column()
  declare position: number
}
