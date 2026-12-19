import { CoreProcedures } from '#services/core_procedures'
import { OrderSettlement } from '#services/order_settlement'
import { PaymentClient } from '#services/payment_client'
import { inject } from '@adonisjs/core'
import { Logger } from '@adonisjs/core/logger'

@inject()
export class OrderRecovery {
  constructor(
    private procedures: CoreProcedures,
    private payments: PaymentClient,
    private settlement: OrderSettlement,
    private logger: Logger
  ) {}

  async settleOpenOrders() {
    for (const order of await this.procedures.listOpenOrders()) {
      const charge = await this.payments.findCharge(order.order_number, order.credit_amount)
      if (charge.state === 'unreachable') {
        return
      }
      try {
        await this.settlement.settle(order.order_number, charge)
      } catch (error) {
        this.logger.error({ err: error }, `Reprise impossible : commande ${order.order_number}.`)
      }
    }
  }
}
