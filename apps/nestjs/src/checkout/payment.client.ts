import { Injectable } from '@nestjs/common';
import { HttpClient, HttpClientError } from '@nestjs/http-client';
import type Big from 'big.js';
import { z } from 'zod';
import { formatMoney } from '../http/amounts.js';

const chargeSchema = z.object({
  chargeId: z.string().nullish(),
  amount: z.string().regex(/^\d+\.\d{2}$/),
  status: z.enum(['approved', 'declined']),
});

export type SettledCharge =
  | { state: 'approved'; chargeId: string | null; amount: string }
  | { state: 'declined' };

export type ChargeResult =
  SettledCharge | { state: 'not_found' } | { state: 'unreachable' };

const NOTHING_TO_CHARGE: ChargeResult = {
  state: 'approved',
  chargeId: null,
  amount: '0.00',
};

const UNREACHABLE: ChargeResult = { state: 'unreachable' };

@Injectable()
export class PaymentClient {
  constructor(private readonly http: HttpClient) {}

  async charge(
    orderNumber: string,
    creditAmount: Big,
    paymentToken: string,
  ): Promise<ChargeResult> {
    if (creditAmount.eq(0)) {
      return NOTHING_TO_CHARGE;
    }
    const charge = await this.whenReachable(async () => {
      const { status, data } = await this.http.post('/charges', {
        json: { orderNumber, amount: formatMoney(creditAmount), paymentToken },
      });
      return status === 201 || status === 402
        ? this.readCharge(data)
        : UNREACHABLE;
    });
    return charge.state === 'unreachable'
      ? this.findCharge(orderNumber, creditAmount)
      : charge;
  }

  async findCharge(
    orderNumber: string,
    creditAmount: Big,
  ): Promise<ChargeResult> {
    if (creditAmount.eq(0)) {
      return NOTHING_TO_CHARGE;
    }
    return this.whenReachable(async () => {
      const { status, data } = await this.http.get('/charges/:orderNumber', {
        params: { orderNumber },
      });
      if (status === 404) {
        return { state: 'not_found' };
      }
      return status === 200 ? this.readCharge(data) : UNREACHABLE;
    });
  }

  private async whenReachable(
    request: () => Promise<ChargeResult>,
  ): Promise<ChargeResult> {
    try {
      return await request();
    } catch (error) {
      if (error instanceof HttpClientError) {
        return UNREACHABLE;
      }
      throw error;
    }
  }

  private readCharge(data: unknown): ChargeResult {
    const { success, data: charge } = chargeSchema.safeParse(data);
    if (!success) {
      return UNREACHABLE;
    }
    return charge.status === 'approved'
      ? {
          state: 'approved',
          chargeId: charge.chargeId ?? null,
          amount: charge.amount,
        }
      : { state: 'declined' };
  }
}
