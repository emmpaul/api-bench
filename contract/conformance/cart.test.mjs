import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import {
  api, codeFor, expectError, expectStatus, fixtures, openSession, pricingCases, putCart, RESERVED_NAMES, taxes,
} from './support.mjs';

let pricingToken;
before(async () => {
  pricingToken = await openSession(codeFor('emptyCards', 'cart.pricing'));
});

// Solde à zéro : tout le total passe au crédit. Les lignes sont envoyées à l'envers,
// la réponse doit les trier par productId.
assert.equal(pricingCases.length, 13);
for (const pricing of pricingCases) {
  test(`PUT /cart, ${pricing.name}`, async () => {
    const sent = pricing.lines.map((line) => [line.productId, line.quantity]).reverse();
    assert.deepEqual(expectStatus(await putCart(pricingToken, sent), 200), {
      lines: pricing.lines.map((line) => ({
        productId: line.productId,
        name: RESERVED_NAMES[line.productId],
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
      })),
      subtotal: pricing.subtotal,
      taxes: taxes(pricing.tax1, pricing.tax2),
      total: pricing.total,
      balance: '0.00',
      giftAmount: '0.00',
      creditAmount: pricing.total,
    });
  });
}

test('le solde paie le total, puis le crédit prend le reste ; un panier remplace le précédent', async () => {
  const token = await openSession(codeFor('fiftyCards', 'cart.gift'));
  assert.deepEqual(expectStatus(await putCart(token, [[4, 1]]), 200), {
    lines: [{ productId: 4, name: 'Conformité Banane 50 zeste', quantity: 1, unitPrice: '99.99', lineTotal: '99.99' }],
    subtotal: '99.99',
    taxes: taxes('6.00', '8.87'),
    total: '114.86',
    balance: '50.00',
    giftAmount: '50.00',
    creditAmount: '64.86',
  });
  assert.deepEqual(expectStatus(await putCart(token, [[1, 1]]), 200), {
    lines: [{ productId: 1, name: 'Conformité Figue', quantity: 1, unitPrice: '12.00', lineTotal: '12.00' }],
    subtotal: '12.00',
    taxes: taxes('0.72', '1.07'),
    total: '13.79',
    balance: '50.00',
    giftAmount: '13.79',
    creditAmount: '0.00',
  });
  assert.deepEqual(expectStatus(await putCart(token, []), 200), {
    lines: [],
    subtotal: '0.00',
    taxes: taxes('0.00', '0.00'),
    total: '0.00',
    balance: '50.00',
    giftAmount: '0.00',
    creditAmount: '0.00',
  });
});

test('PUT /cart : entrées invalides', async () => {
  const token = await openSession(codeFor('emptyCards', 'cart.validation'));
  const line = { productId: 1, quantity: 1 };
  const invalidBodies = [
    {},
    [],
    { lines: null },
    { lines: 'non' },
    { lines: [null] },
    { lines: [{ productId: 1 }] },
    { lines: [{ quantity: 1 }] },
    { lines: [{ ...line, quantity: 0 }] },
    { lines: [{ ...line, quantity: -1 }] },
    { lines: [{ ...line, quantity: 100 }] },
    { lines: [{ ...line, quantity: 1.5 }] },
    { lines: [{ ...line, quantity: '2' }] },
    { lines: [{ ...line, productId: 'abc' }] },
    { lines: [{ ...line, productId: '1' }] },
    { lines: [{ ...line, productId: 2147483648 }] },
    { lines: [line, { productId: 1, quantity: 2 }] },
    { lines: Array.from({ length: 51 }, (_, i) => ({ productId: 2_000_000_001 + i, quantity: 1 })) },
  ];
  for (const body of invalidBodies) {
    expectError(await api('PUT', '/cart', { token, body }), 400, 'invalid_request');
  }
});

test('PUT /cart : produit inconnu ou hors catalogue', async () => {
  const card = fixtures.cards.find(({ catalogId }) => fixtures.hiddenProductIds[catalogId].length > 0);
  const token = await openSession(card.code);
  expectError(await putCart(token, [[1, 1], [2147483647, 1]]), 422, 'product_unavailable');
  expectError(
    await putCart(token, [[1, 1], [fixtures.hiddenProductIds[card.catalogId][0], 1]]),
    422,
    'product_unavailable',
  );
  // Cinquante lignes passent la validation : le refus vient des produits, pas du nombre.
  const fiftyLines = Array.from({ length: 50 }, (_, i) => [2_000_000_001 + i, 1]);
  expectError(await putCart(token, fiftyLines), 422, 'product_unavailable');
});

test("PUT /cart : une session de bon n'a pas de panier", async () => {
  const token = await openSession(codeFor('vouchers', 'cart.voucher-session'));
  expectError(await putCart(token, [[1, 1]]), 409, 'wrong_session_kind');
});
