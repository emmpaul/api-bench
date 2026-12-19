import { Injectable } from '@nestjs/common';
import { CoreProcedures } from '../database/core-procedures.js';
import type { ReceiptRow } from '../database/procedure-rows.js';
import { formatMoney, formatRate } from '../http/amounts.js';

@Injectable()
export class ReceiptsService {
  constructor(private readonly procedures: CoreProcedures) {}

  async find(token: string, orderNumber: string) {
    const rows = await this.procedures.getReceipt(token, orderNumber);
    const lines = rows.filter((row): row is ReceiptRow => row.outcome === 'ok');
    const [header] = lines;
    if (!header) {
      return null;
    }
    return {
      number: header.order_number,
      status: header.status,
      lines: lines.map((line) => ({
        productId: line.product_id,
        quantity: line.quantity,
        unitPrice: formatMoney(line.unit_price),
        lineTotal: formatMoney(line.line_total),
      })),
      subtotal: formatMoney(header.subtotal),
      taxes: [
        {
          code: header.tax1_code,
          rate: formatRate(header.tax1_rate),
          amount: formatMoney(header.tax1_amount),
        },
        {
          code: header.tax2_code,
          rate: formatRate(header.tax2_rate),
          amount: formatMoney(header.tax2_amount),
        },
      ],
      total: formatMoney(header.total),
      giftAmount: formatMoney(header.gift_amount),
      creditAmount: formatMoney(header.credit_amount),
    };
  }
}
