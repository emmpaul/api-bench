import { type DriverDecimal, exactDecimal, formatMoney } from '#services/money'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import type Big from 'big.js'

export default class Product extends BaseModel {
  static table = 'app.product'

  @column({ columnName: 'product_id', isPrimary: true })
  declare id: number

  @column({ serializeAs: null })
  declare catalogId: number

  @column({ serializeAs: null })
  declare lang: string

  @column()
  declare name: string

  @column()
  declare description: string

  @column({ serializeAs: 'categoryId' })
  declare categoryId: number

  @column({ serializeAs: 'regionId' })
  declare regionId: number

  @column()
  declare supplier: string

  @column({
    consume: (value: DriverDecimal) => exactDecimal(value),
    serialize: (price: Big) => formatMoney(price),
  })
  declare price: Big
}
