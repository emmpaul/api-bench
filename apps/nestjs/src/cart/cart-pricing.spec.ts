import Big from 'big.js';
import pricing from '../../../../contract/pricing-cases.json' with { type: 'json' };
import { priceCart } from './cart-pricing.js';

const rates = [
  { code: 'T1', rate: new Big(pricing.rates.T1) },
  { code: 'T2', rate: new Big(pricing.rates.T2) },
];

const price = (lines: [string, number][], balance: string) => {
  const cart = priceCart(
    lines.map(([unitPrice, quantity]) => ({
      unitPrice: new Big(unitPrice),
      quantity,
    })),
    rates,
    new Big(balance),
  );
  return {
    lineTotals: cart.lines.map(({ lineTotal }) => lineTotal.toFixed()),
    subtotal: cart.subtotal.toFixed(),
    taxes: cart.taxes.map(({ amount }) => amount.toFixed()),
    total: cart.total.toFixed(),
    giftAmount: cart.giftAmount.toFixed(),
    creditAmount: cart.creditAmount.toFixed(),
  };
};

const withoutTrailingZeros = (amount: string) => new Big(amount).toFixed();

describe('priceCart', () => {
  it('couvre les treize cas communs', () => {
    expect(pricing.cases).toHaveLength(13);
  });

  it.each(pricing.cases)('$name', (expected) => {
    const cart = price(
      expected.lines.map(({ unitPrice, quantity }) => [unitPrice, quantity]),
      '0',
    );
    expect(cart).toEqual({
      lineTotals: expected.lines.map(({ lineTotal }) =>
        withoutTrailingZeros(lineTotal),
      ),
      subtotal: withoutTrailingZeros(expected.subtotal),
      taxes: [expected.tax1, expected.tax2].map(withoutTrailingZeros),
      total: withoutTrailingZeros(expected.total),
      giftAmount: '0',
      creditAmount: withoutTrailingZeros(expected.total),
    });
  });

  it('prend le solde en entier quand il ne suffit pas', () => {
    expect(price([['99.99', 1]], '50.00')).toMatchObject({
      giftAmount: '50',
      creditAmount: '64.86',
    });
  });

  it('ne prend que le total quand le solde suffit', () => {
    expect(price([['12.00', 1]], '50.00')).toMatchObject({
      giftAmount: '13.79',
      creditAmount: '0',
    });
  });
});
