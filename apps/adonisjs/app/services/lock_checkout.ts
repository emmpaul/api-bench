import { UnexpectedOutcomeError } from '#exceptions/outcome_refusal'
import { CheckoutFlow, requireOrder } from '#services/checkout_flow'
import { CoreProcedures } from '#services/core_procedures'
import { PaymentClient } from '#services/payment_client'
import { inject } from '@adonisjs/core'
import { Database } from '@adonisjs/lucid/database'

@inject()
export class LockCheckout extends CheckoutFlow {
  constructor(
    private database: Database,
    private payments: PaymentClient
  ) {
    super()
  }

  place(token: string, attemptKey: string, paymentToken: string) {
    return this.database.transaction(async (transaction) => {
      const procedures = new CoreProcedures(transaction)
      const order = requireOrder(await procedures.lockOrder(token, attemptKey))
      const orderNumber = order.order_number
      if (order.outcome === 'replay') {
        return { orderNumber, isReplay: true }
      }
      const charge = await this.payments.charge(orderNumber, order.credit_amount, paymentToken)
      const { outcome } =
        charge.state === 'approved'
          ? await procedures.finishLockedOrder(orderNumber, true, charge.chargeId, charge.amount)
          : await procedures.finishLockedOrder(orderNumber, false, null, '0')
      if (outcome !== 'confirmed' && outcome !== 'declined') {
        throw new UnexpectedOutcomeError(outcome)
      }
      return { orderNumber, isReplay: false }
    })
  }
}
