import type { StartedOrder } from '../database/procedure-rows.js';
import { refusalFor } from '../http/outcome-refusal.js';

export interface PlacedOrder {
  orderNumber: string;
  isReplay: boolean;
}

export abstract class CheckoutFlow {
  abstract place(
    token: string,
    attemptKey: string,
    paymentToken: string,
  ): Promise<PlacedOrder>;
}

export function requireOrder(order: StartedOrder) {
  if (!('order_number' in order) || order.order_number === null) {
    throw refusalFor(order.outcome);
  }
  return order;
}
