import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { NodeResponse } from '@nestjs/platform-node';
import { z } from 'zod';
import { ApiException } from '../http/api-exception.js';
import {
  CurrentSession,
  SessionGuard,
  type Session,
} from '../sessions/session.guard.js';
import { CheckoutFlow } from './checkout-flow.js';
import { ReceiptsService } from './receipts.service.js';

const checkoutRequestSchema = z.object({
  attemptKey: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  paymentToken: z.string().min(1).max(64),
});

@Controller()
@UseGuards(SessionGuard)
export class CheckoutController {
  constructor(
    private readonly flow: CheckoutFlow,
    private readonly receipts: ReceiptsService,
  ) {}

  @Post('checkout')
  async checkout(
    @CurrentSession() { token }: Session,
    @Body({ schema: checkoutRequestSchema })
    { attemptKey, paymentToken }: z.infer<typeof checkoutRequestSchema>,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    const placed = await this.flow.place(token, attemptKey, paymentToken);
    const receipt = await this.receipts.find(token, placed.orderNumber);
    if (!receipt) {
      throw new Error(`Reçu introuvable : commande ${placed.orderNumber}.`);
    }
    if (receipt.status === 'declined') {
      throw new ApiException('payment_declined');
    }
    if (receipt.status === 'pending') {
      response.status(HttpStatus.ACCEPTED);
    } else if (placed.isReplay) {
      response.status(HttpStatus.OK);
    }
    return receipt;
  }

  @Get('orders/:number')
  async getOrder(
    @CurrentSession() { token }: Session,
    @Param('number') number: string,
  ) {
    const receipt = await this.receipts.find(token, number);
    if (!receipt) {
      throw new ApiException('order_not_found');
    }
    return receipt;
  }
}
