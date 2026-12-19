import { CheckoutFlow, requireOrder } from '#services/checkout_flow'
import { CoreProcedures } from '#services/core_procedures'
import { OrderSettlement } from '#services/order_settlement'
import { PaymentClient } from '#services/payment_client'
import { inject } from '@adonisjs/core'

@inject()
export class HoldCheckout extends CheckoutFlow {
  constructor(
    private procedures: CoreProcedures,
    private payments: PaymentClient,
    private settlement: OrderSettlement
  ) {
    super()
  }

  async place(token: string, attemptKey: string, paymentToken: string) {
    const order = requireOrder(await this.procedures.holdOrder(token, attemptKey))
    const orderNumber = order.order_number
    if (order.outcome === 'replay') {
      return { orderNumber, isReplay: true }
    }
    const charge = await this.payments.charge(orderNumber, order.credit_amount, paymentToken)
    if (charge.state === 'approved' || charge.state === 'declined') {
      await this.settlement.settle(orderNumber, charge)
    }
    return { orderNumber, isReplay: false }
  }
}
