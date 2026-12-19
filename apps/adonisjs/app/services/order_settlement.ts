import { UnexpectedOutcomeError } from '#exceptions/outcome_refusal'
import { CoreProcedures } from '#services/core_procedures'
import type { ChargeResult } from '#services/payment_client'
import type { SettledOrder } from '#services/procedure_rows'
import { inject } from '@adonisjs/core'

const SETTLED_HERE_OR_ELSEWHERE: SettledOrder['outcome'][] = [
  'confirmed',
  'released',
  'not_pending',
]

@inject()
export class OrderSettlement {
  constructor(private procedures: CoreProcedures) {}

  async settle(orderNumber: string, charge: ChargeResult) {
    const { outcome } =
      charge.state === 'approved'
        ? await this.procedures.confirmOrder(orderNumber, charge.chargeId, charge.amount)
        : await this.procedures.releaseOrder(orderNumber)
    if (!SETTLED_HERE_OR_ELSEWHERE.includes(outcome)) {
      throw new UnexpectedOutcomeError(outcome)
    }
  }
}
