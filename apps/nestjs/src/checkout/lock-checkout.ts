import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CoreProcedures } from '../database/core-procedures.js';
import { UnexpectedOutcomeError } from '../http/outcome-refusal.js';
import { CheckoutFlow, requireOrder } from './checkout-flow.js';
import { PaymentClient } from './payment.client.js';

@Injectable()
export class LockCheckout extends CheckoutFlow {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly procedures: CoreProcedures,
    private readonly payments: PaymentClient,
  ) {
    super();
  }

  place(token: string, attemptKey: string, paymentToken: string) {
    return this.dataSource.transaction(async (transaction) => {
      const procedures = this.procedures.within(transaction);
      const order = requireOrder(await procedures.lockOrder(token, attemptKey));
      const orderNumber = order.order_number;
      if (order.outcome === 'replay') {
        return { orderNumber, isReplay: true };
      }
      const charge = await this.payments.charge(
        orderNumber,
        order.credit_amount,
        paymentToken,
      );
      const { outcome } =
        charge.state === 'approved'
          ? await procedures.finishLockedOrder(
              orderNumber,
              true,
              charge.chargeId,
              charge.amount,
            )
          : await procedures.finishLockedOrder(orderNumber, false, null, '0');
      if (outcome !== 'confirmed' && outcome !== 'declined') {
        throw new UnexpectedOutcomeError(outcome);
      }
      return { orderNumber, isReplay: false };
    });
  }
}
