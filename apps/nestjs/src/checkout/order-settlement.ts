import { Injectable } from '@nestjs/common';
import { CoreProcedures } from '../database/core-procedures.js';
import type { SettledOrder } from '../database/procedure-rows.js';
import { UnexpectedOutcomeError } from '../http/outcome-refusal.js';
import type { ChargeResult } from './payment.client.js';

const SETTLED_HERE_OR_ELSEWHERE: SettledOrder['outcome'][] = [
  'confirmed',
  'released',
  'not_pending',
];

@Injectable()
export class OrderSettlement {
  constructor(private readonly procedures: CoreProcedures) {}

  async settle(orderNumber: string, charge: ChargeResult) {
    const { outcome } =
      charge.state === 'approved'
        ? await this.procedures.confirmOrder(
            orderNumber,
            charge.chargeId,
            charge.amount,
          )
        : await this.procedures.releaseOrder(orderNumber);
    if (!SETTLED_HERE_OR_ELSEWHERE.includes(outcome)) {
      throw new UnexpectedOutcomeError(outcome);
    }
  }
}
