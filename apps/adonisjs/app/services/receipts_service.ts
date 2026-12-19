import { CoreProcedures } from '#services/core_procedures'
import { type DriverDecimal, exactDecimal, formatMoney, formatRate } from '#services/money'
import type { ReceiptRow } from '#services/procedure_rows'
import { inject } from '@adonisjs/core'

const money = (value: DriverDecimal) => formatMoney(exactDecimal(value))

const taxLine = (code: string, rate: DriverDecimal, amount: DriverDecimal) => ({
  code,
  rate: formatRate(exactDecimal(rate)),
  amount: money(amount),
})

@inject()
export class ReceiptsService {
  constructor(private procedures: CoreProcedures) {}

  async find(token: string, orderNumber: string) {
    const rows = await this.procedures.getReceipt(token, orderNumber)
    const lines = rows.filter((row): row is ReceiptRow => row.outcome === 'ok')
    const [header] = lines
    if (!header) {
      return null
    }
    return {
      number: header.order_number,
      status: header.status,
      lines: lines.map((line) => ({
        productId: line.product_id,
        quantity: line.quantity,
        unitPrice: money(line.unit_price),
        lineTotal: money(line.line_total),
      })),
      subtotal: money(header.subtotal),
      taxes: [
        taxLine(header.tax1_code, header.tax1_rate, header.tax1_amount),
        taxLine(header.tax2_code, header.tax2_rate, header.tax2_amount),
      ],
      total: money(header.total),
      giftAmount: money(header.gift_amount),
      creditAmount: money(header.credit_amount),
    }
  }
}
