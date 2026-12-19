import type {
  BookedVoucher,
  EnteredCode,
  OpenOrder,
  ReceiptRow,
  Refusal,
  SavedCart,
  SessionBalance,
  SettledOrder,
  StartedOrder,
} from '#services/procedure_rows'
import type { Database } from '@adonisjs/lucid/database'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

type ProcedureParameters = Record<string, string | boolean | null>

export class CoreProcedures {
  constructor(private client: Database | TransactionClientContract) {}

  enterCode(code: string, clientKey: string, date: string | null) {
    return this.#executeForRow<EnteredCode>('EnterCode', {
      code,
      client_key: clientKey,
      on_date: date,
    })
  }

  getBalance(token: string) {
    return this.#executeForRow<SessionBalance>('GetBalance', { token })
  }

  saveCart(token: string, linesJson: string) {
    return this.#executeForRow<SavedCart>('SaveCart', { token, lines: linesJson })
  }

  holdOrder(token: string, attemptKey: string) {
    return this.#executeForRow<StartedOrder>('HoldOrder', { token, attempt_key: attemptKey })
  }

  confirmOrder(orderNumber: string, chargeId: string | null, chargedAmount: string) {
    return this.#executeForRow<SettledOrder>('ConfirmOrder', {
      order_number: orderNumber,
      charge_id: chargeId,
      charged_amount: chargedAmount,
    })
  }

  releaseOrder(orderNumber: string) {
    return this.#executeForRow<SettledOrder>('ReleaseOrder', { order_number: orderNumber })
  }

  listOpenOrders() {
    return this.#execute<OpenOrder>('ListOpenOrders')
  }

  lockOrder(token: string, attemptKey: string) {
    return this.#executeForRow<StartedOrder>('LockOrder', { token, attempt_key: attemptKey })
  }

  finishLockedOrder(
    orderNumber: string,
    approved: boolean,
    chargeId: string | null,
    chargedAmount: string
  ) {
    return this.#executeForRow<SettledOrder>('FinishLockedOrder', {
      order_number: orderNumber,
      approved,
      charge_id: chargeId,
      charged_amount: chargedAmount,
    })
  }

  getReceipt(token: string, orderNumber: string) {
    return this.#execute<ReceiptRow | Refusal<'unknown_session' | 'unknown_order'>>('GetReceipt', {
      token,
      order_number: orderNumber,
    })
  }

  bookVoucher(token: string, date: string | null) {
    return this.#executeForRow<BookedVoucher>('BookVoucher', { token, on_date: date })
  }

  async #executeForRow<Row>(procedure: string, parameters: ProcedureParameters) {
    const [row] = await this.#execute<Row>(procedure, parameters)
    return row
  }

  #execute<Row>(procedure: string, parameters: ProcedureParameters = {}): Promise<Row[]> {
    const assignments = Object.keys(parameters).map((name) => `@${name} = ?`)
    return this.client
      .rawQuery<Row[]>(
        `EXEC app.${procedure} ${assignments.join(', ')}`,
        Object.values(parameters) as string[]
      )
      .exec()
  }
}
