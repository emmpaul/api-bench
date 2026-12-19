import { priceCart } from '#services/cart_pricing'
import { test } from '@japa/runner'
import Big from 'big.js'
import { readFileSync } from 'node:fs'

interface PricingCase {
  name: string
  lines: { productId: number; quantity: number; unitPrice: string; lineTotal: string }[]
  subtotal: string
  tax1: string
  tax2: string
  total: string
}

const { rates, cases } = JSON.parse(
  readFileSync(new URL('../../../../contract/pricing-cases.json', import.meta.url), 'utf8')
) as { rates: Record<string, string>; cases: PricingCase[] }

const taxRates = Object.entries(rates).map(([code, rate]) => ({ code, rate: new Big(rate) }))

const price = (lines: { unitPrice: string; quantity: number }[], balance: string) =>
  priceCart(
    lines.map((line) => ({ ...line, unitPrice: new Big(line.unitPrice) })),
    taxRates,
    new Big(balance)
  )

test.group('Calcul du panier', () => {
  test('les treize cas du contrat sont lus', ({ assert }) => {
    assert.lengthOf(cases, 13)
  })

  test('{name}')
    .with(cases)
    .run(({ assert }, { lines, subtotal, tax1, tax2, total }) => {
      const cart = price(lines, '0')
      assert.deepEqual(
        cart.lines.map(({ lineTotal }) => lineTotal.toFixed()),
        lines.map(({ lineTotal }) => new Big(lineTotal).toFixed())
      )
      assert.equal(cart.subtotal.toFixed(), new Big(subtotal).toFixed())
      assert.deepEqual(
        cart.taxes.map(({ code, amount }) => [code, amount.toFixed()]),
        [
          ['T1', new Big(tax1).toFixed()],
          ['T2', new Big(tax2).toFixed()],
        ]
      )
      assert.equal(cart.total.toFixed(), new Big(total).toFixed())
      assert.equal(cart.creditAmount.toFixed(), new Big(total).toFixed())
    })

  test('la carte paie le total, le crédit prend le reste')
    .with([
      { balance: '50', gift: '13.79', credit: '0' },
      { balance: '13.79', gift: '13.79', credit: '0' },
      { balance: '13.78', gift: '13.78', credit: '0.01' },
    ])
    .run(({ assert }, { balance, gift, credit }) => {
      const cart = price([{ unitPrice: '12.00', quantity: 1 }], balance)
      assert.equal(cart.giftAmount.toFixed(), gift)
      assert.equal(cart.creditAmount.toFixed(), credit)
    })

  test('un panier vide garde ses deux taxes à zéro', ({ assert }) => {
    const cart = price([], '50')
    assert.deepEqual(
      cart.taxes.map(({ code, amount }) => [code, amount.toFixed()]),
      [
        ['T1', '0'],
        ['T2', '0'],
      ]
    )
    assert.equal(cart.total.toFixed(), '0')
  })
})
