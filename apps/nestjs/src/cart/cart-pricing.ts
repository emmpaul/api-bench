import Big from 'big.js';

interface PricedLine {
  unitPrice: Big;
  quantity: number;
}

interface Rate {
  code: string;
  rate: Big;
}

const ZERO = new Big(0);

const sum = (amounts: Big[]) =>
  amounts.reduce((total, amount) => total.plus(amount), ZERO);

export function priceCart<Line extends PricedLine>(
  lines: Line[],
  rates: Rate[],
  balance: Big,
) {
  const pricedLines = lines.map((line) => ({
    ...line,
    lineTotal: line.unitPrice.times(line.quantity),
  }));
  const subtotal = sum(pricedLines.map(({ lineTotal }) => lineTotal));
  const taxes = rates.map(({ code, rate }) => ({
    code,
    rate,
    amount: subtotal.times(rate).round(2, Big.roundHalfUp),
  }));
  const total = subtotal.plus(sum(taxes.map(({ amount }) => amount)));
  const giftAmount = balance.lt(total) ? balance : total;
  return {
    lines: pricedLines,
    subtotal,
    taxes,
    total,
    balance,
    giftAmount,
    creditAmount: total.minus(giftAmount),
  };
}
