import { Injectable, Logger, Module } from '@nestjs/common';
import { Cron, CronExpression, ScheduleModule } from '@nestjs/schedule';
import { CoreProcedures } from '../database/core-procedures.js';
import { CheckoutModule } from './checkout.module.js';
import { OrderSettlement } from './order-settlement.js';
import { PaymentClient } from './payment.client.js';

@Injectable()
export class OrderRecovery {
  private readonly logger = new Logger(OrderRecovery.name);

  constructor(
    private readonly procedures: CoreProcedures,
    private readonly payments: PaymentClient,
    private readonly settlement: OrderSettlement,
  ) {}

  @Cron(CronExpression.EVERY_5_SECONDS, { waitForCompletion: true })
  async settleOpenOrders() {
    for (const order of await this.procedures.listOpenOrders()) {
      const charge = await this.payments.findCharge(
        order.order_number,
        order.credit_amount,
      );
      if (charge.state === 'unreachable') {
        return;
      }
      try {
        await this.settlement.settle(order.order_number, charge);
      } catch (error) {
        this.logger.error(error);
      }
    }
  }
}

@Module({
  imports: [ScheduleModule.forRoot(), CheckoutModule],
  providers: [OrderRecovery],
})
export class OrderRecoveryModule {}
