import { ApiException } from '#exceptions/api_exception'
import { CheckoutFlow } from '#services/checkout_flow'
import { ReceiptsService } from '#services/receipts_service'
import { checkoutValidator } from '#validators/order'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class OrdersController {
  constructor(
    private checkout: CheckoutFlow,
    private receipts: ReceiptsService
  ) {}

  async store({ request, response, customerSession: { token } }: HttpContext) {
    const { attemptKey, paymentToken } = await request.validateUsing(checkoutValidator, {
      data: request.body(),
    })
    const { orderNumber, isReplay } = await this.checkout.place(token, attemptKey, paymentToken)
    const receipt = await this.receipts.find(token, orderNumber)
    if (!receipt) {
      throw new Error(`Reçu introuvable : commande ${orderNumber}.`)
    }
    if (receipt.status === 'declined') {
      throw new ApiException('payment_declined')
    }
    if (receipt.status === 'pending') {
      return response.accepted(receipt)
    }
    return isReplay ? response.ok(receipt) : response.created(receipt)
  }

  async show({ request, customerSession: { token } }: HttpContext) {
    const receipt = await this.receipts.find(token, request.param('number'))
    if (!receipt) {
      throw new ApiException('order_not_found')
    }
    return receipt
  }
}
