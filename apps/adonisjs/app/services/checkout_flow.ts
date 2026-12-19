import { refusalFor } from '#exceptions/outcome_refusal'
import type { StartedOrder } from '#services/procedure_rows'

export interface PlacedOrder {
  orderNumber: string
  isReplay: boolean
}

export abstract class CheckoutFlow {
  abstract place(token: string, attemptKey: string, paymentToken: string): Promise<PlacedOrder>
}

export function requireOrder(order: StartedOrder) {
  if (!('order_number' in order) || order.order_number === null) {
    throw refusalFor(order.outcome)
  }
  return order
}
