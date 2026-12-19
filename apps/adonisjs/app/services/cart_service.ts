import type { CustomerSession } from '#middleware/customer_session_middleware'
import { refusalFor } from '#exceptions/outcome_refusal'
import Product from '#models/product'
import TaxRate from '#models/tax_rate'
import { priceCart } from '#services/cart_pricing'
import { CoreProcedures } from '#services/core_procedures'
import type { RequestedLine } from '#validators/cart'
import { inject } from '@adonisjs/core'

@inject()
export class CartService {
  constructor(private procedures: CoreProcedures) {}

  async replace({ token, catalogId, balance }: CustomerSession, requested: RequestedLine[]) {
    const { outcome } = await this.procedures.saveCart(token, JSON.stringify(requested))
    if (outcome !== 'ok') {
      throw refusalFor(outcome)
    }
    const lines = requested.length ? await this.#readLines(catalogId, requested) : []
    if (lines.length !== requested.length) {
      throw refusalFor('product_unavailable')
    }
    const rates = await TaxRate.query().select('code', 'rate').orderBy('position')
    return priceCart(lines, rates, balance)
  }

  async #readLines(catalogId: number, requested: RequestedLine[]) {
    const quantities = new Map(requested.map(({ productId, quantity }) => [productId, quantity]))
    const products = await Product.query()
      .select('id', 'name', 'price')
      .where({ catalogId, lang: 'fr' })
      .whereIn('id', [...quantities.keys()])
      .orderBy('id')
    return products.map(({ id, name, price }) => ({
      productId: id,
      name,
      quantity: quantities.get(id)!,
      unitPrice: price,
    }))
  }
}
