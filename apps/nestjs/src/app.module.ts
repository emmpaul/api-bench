import { Module } from '@nestjs/common';
import { ConditionalModule, ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { BookingsController } from './bookings/bookings.controller.js';
import { CartModule } from './cart/cart.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { CheckoutModule } from './checkout/checkout.module.js';
import { OrderRecoveryModule } from './checkout/order-recovery.module.js';
import { environmentSchema } from './config/environment.js';
import { DatabaseModule } from './database/database.module.js';
import { PingController } from './health/ping.controller.js';
import { ApiExceptionFilter } from './http/api-exception.filter.js';
import { validationPipe } from './http/validation.js';
import { SessionsController } from './sessions/sessions.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: environmentSchema,
    }),
    DatabaseModule,
    CatalogModule,
    CartModule,
    CheckoutModule,
    ConditionalModule.registerWhen(
      OrderRecoveryModule,
      ({ CHECKOUT_MODE, ORDER_RECOVERY }) =>
        CHECKOUT_MODE !== 'lock' && ORDER_RECOVERY !== 'off',
      { debug: false },
    ),
  ],
  controllers: [PingController, SessionsController, BookingsController],
  providers: [
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_PIPE, useValue: validationPipe },
  ],
})
export class AppModule {}
