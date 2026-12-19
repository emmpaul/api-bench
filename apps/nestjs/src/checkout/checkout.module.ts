import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpClientModule } from '@nestjs/http-client';
import type { Environment } from '../config/environment.js';
import { CheckoutController } from './checkout.controller.js';
import { CheckoutFlow } from './checkout-flow.js';
import { HoldCheckout } from './hold-checkout.js';
import { LockCheckout } from './lock-checkout.js';
import { OrderSettlement } from './order-settlement.js';
import { PaymentClient } from './payment.client.js';
import { ReceiptsService } from './receipts.service.js';

const PAYMENT_TIMEOUT_MILLISECONDS = 3_000;

@Module({
  imports: [
    HttpClientModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => ({
        baseUrl: config.get('PAYMENT_URL', { infer: true }),
        timeout: PAYMENT_TIMEOUT_MILLISECONDS,
        retry: false,
        throwOnHttpError: false,
      }),
    }),
  ],
  controllers: [CheckoutController],
  providers: [
    PaymentClient,
    OrderSettlement,
    ReceiptsService,
    HoldCheckout,
    LockCheckout,
    {
      provide: CheckoutFlow,
      inject: [ConfigService, HoldCheckout, LockCheckout],
      useFactory: (
        config: ConfigService<Environment, true>,
        hold: HoldCheckout,
        lock: LockCheckout,
      ) =>
        config.get('CHECKOUT_MODE', { infer: true }) === 'lock' ? lock : hold,
    },
  ],
  exports: [PaymentClient, OrderSettlement],
})
export class CheckoutModule {}
