import { CartService } from '#services/cart_service'
import { formatMoney, formatRate } from '#services/money'
import { cartValidator } from '#validators/cart'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class CartsController {
  constructor(private carts: CartService) {}

  async update({ request, customerSession }: HttpContext) {
    const { lines } = await request.validateUsing(cartValidator, { data: request.body() })
    const cart = await this.carts.replace(customerSession, lines)
    return {
      lines: cart.lines.map((line) => ({
        ...line,
        unitPrice: formatMoney(line.unitPrice),
        lineTotal: formatMoney(line.lineTotal),
      })),
      subtotal: formatMoney(cart.subtotal),
      taxes: cart.taxes.map(({ code, rate, amount }) => ({
        code,
        rate: formatRate(rate),
        amount: formatMoney(amount),
      })),
      total: formatMoney(cart.total),
      balance: formatMoney(cart.balance),
      giftAmount: formatMoney(cart.giftAmount),
      creditAmount: formatMoney(cart.creditAmount),
    }
  }
}
