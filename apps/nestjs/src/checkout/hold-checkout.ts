import { Injectable } from '@nestjs/common';
import { CoreProcedures } from '../database/core-procedures.js';
import { CheckoutFlow, requireOrder } from './checkout-flow.js';
import { OrderSettlement } from './order-settlement.js';
import { PaymentClient } from './payment.client.js';

@Injectable()
export class HoldCheckout extends CheckoutFlow {
  constructor(
    private readonly procedures: CoreProcedures,
    private readonly payments: PaymentClient,
    private readonly settlement: OrderSettlement,
  ) {
    super();
  }

  async place(token: string, attemptKey: string, paymentToken: string) {
    const order = requireOrder(
      await this.procedures.holdOrder(token, attemptKey),
    );
    const orderNumber = order.order_number;
    if (order.outcome === 'replay') {
      return { orderNumber, isReplay: true };
    }
    const charge = await this.payments.charge(
      orderNumber,
      order.credit_amount,
      paymentToken,
    );
    if (charge.state === 'approved' || charge.state === 'declined') {
      await this.settlement.settle(orderNumber, charge);
    }
    return { orderNumber, isReplay: false };
  }
}
