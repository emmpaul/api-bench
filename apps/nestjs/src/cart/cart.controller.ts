import { Body, Controller, Put, UseGuards } from '@nestjs/common';
import { formatMoney, formatRate } from '../http/amounts.js';
import {
  CurrentSession,
  SessionGuard,
  type Session,
} from '../sessions/session.guard.js';
import { cartRequestSchema, type CartRequest } from './cart.schemas.js';
import { CartService } from './cart.service.js';

@Controller('cart')
@UseGuards(SessionGuard)
export class CartController {
  constructor(private readonly carts: CartService) {}

  @Put()
  async replace(
    @CurrentSession() session: Session,
    @Body({ schema: cartRequestSchema }) body: CartRequest,
  ) {
    const cart = await this.carts.replace(session, body.lines);
    return {
      lines: cart.lines.map((line) => ({
        ...line,
        unitPrice: formatMoney(line.unitPrice),
        lineTotal: formatMoney(line.lineTotal),
      })),
      subtotal: formatMoney(cart.subtotal),
      taxes: cart.taxes.map(({ code, rate, amount }) => ({
        code,
        rate: formatRate(rate),
        amount: formatMoney(amount),
      })),
      total: formatMoney(cart.total),
      balance: formatMoney(cart.balance),
      giftAmount: formatMoney(cart.giftAmount),
      creditAmount: formatMoney(cart.creditAmount),
    };
  }
}
