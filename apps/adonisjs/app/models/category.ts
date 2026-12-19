import { BaseModel, column } from '@adonisjs/lucid/orm'

export default class Category extends BaseModel {
  static table = 'app.category'

  @column({ columnName: 'category_id', isPrimary: true })
  declare id: number

  @column({ serializeAs: null })
  declare lang: string

  @column()
  declare name: string
}
