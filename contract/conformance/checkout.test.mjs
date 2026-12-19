import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  api, balanceOf, checkout, codeFor, expectError, expectOrderNumber, expectStatus, findCharge, fixtures,
  newAttemptKey, openSession, OVER_FIFTY, pricingCases, putCart, taxes,
} from './support.mjs';

test('commande confirmée, rejeu, lecture, solde dépensé, une seule charge du bon montant', async () => {
  const code = codeFor('fiftyCards', 'checkout.confirmed');
  const token = await openSession(code);
  expectStatus(await putCart(token, [[10, 1], [5, 1], [9, 1], [3, 2]]), 200);

  const attemptKey = newAttemptKey().slice(0, 8);
  const order = expectStatus(await checkout(token, 'tok_ok', attemptKey), 201);
  expectOrderNumber(order.number);
  assert.deepEqual(order, {
    number: order.number,
    status: 'confirmed',
    lines: [
      { productId: 3, quantity: 2, unitPrice: '0.01', lineTotal: '0.02' },
      { productId: 5, quantity: 1, unitPrice: '0.40', lineTotal: '0.40' },
      { productId: 9, quantity: 1, unitPrice: '0.08', lineTotal: '0.08' },
      { productId: 10, quantity: 1, unitPrice: '57.25', lineTotal: '57.25' },
    ],
    subtotal: '57.75',
    taxes: taxes('3.47', '5.13'),
    total: '66.35',
    giftAmount: '50.00',
    creditAmount: '16.35',
  });

  assert.deepEqual(expectStatus(await checkout(token, 'tok_ok', attemptKey), 200), order);
  assert.deepEqual(expectStatus(await api('GET', `/orders/${order.number}`, { token }), 200), order);
  assert.deepEqual(await findCharge(order.number), { amount: '16.35', status: 'approved' });
  assert.equal(await balanceOf(code), '0.00');

  // Une commande confirmée vide le panier.
  expectError(await checkout(token), 409, 'cart_empty');
});

test('carte suffisante : aucun appel au paiement, même avec un jeton refusé', async () => {
  const code = codeFor('fiftyCards', 'checkout.gift-only');
  const token = await openSession(code);
  expectStatus(await putCart(token, [[1, 1]]), 200);
  const order = expectStatus(await checkout(token, 'tok_declined', 'k'.repeat(28) + newAttemptKey()), 201);
  assert.equal(order.status, 'confirmed');
  assert.equal(order.giftAmount, '13.79');
  assert.equal(order.creditAmount, '0.00');
  assert.equal(await findCharge(order.number), null);
  assert.equal(await balanceOf(code), '36.21');
});

test('paiement refusé : 402, le même au second envoi, solde rendu, panier gardé', async () => {
  const code = codeFor('fiftyCards', 'checkout.declined');
  const token = await openSession(code);
  expectStatus(await putCart(token, OVER_FIFTY.cart), 200);

  const attemptKey = newAttemptKey();
  const declined = await checkout(token, 'tok_declined', attemptKey);
  expectError(declined, 402, 'payment_declined');
  assert.equal(await balanceOf(code), '50.00');

  const replayed = await checkout(token, 'tok_ok', attemptKey);
  assert.equal(replayed.status, 402, replayed.label);
  assert.deepEqual(replayed.body, declined.body);

  // Le panier est gardé après un refus : une nouvelle clé suffit pour réessayer.
  const order = expectStatus(await checkout(token), 201);
  assert.deepEqual(order, { number: order.number, status: 'confirmed', ...OVER_FIFTY.order });
  assert.equal(await balanceOf(code), '0.00');
});

test('cinq envois simultanés de la même clé : une seule commande', async () => {
  const code = codeFor('fiftyCards', 'checkout.same-key-in-parallel');
  const token = await openSession(code);
  expectStatus(await putCart(token, OVER_FIFTY.cart), 200);

  const attemptKey = newAttemptKey();
  const responses = await Promise.all(Array.from({ length: 5 }, () => checkout(token, 'tok_ok', attemptKey)));
  const created = responses.filter((response) => response.status === 201);
  assert.equal(created.length, 1, responses.map((response) => response.label).join('\n'));
  const order = created[0].body;
  for (const response of responses) {
    // Un envoi qui arrive pendant le paiement voit la commande en attente (202).
    assert.ok([200, 201, 202].includes(response.status), response.label);
    const status = response.status === 202 ? 'pending' : 'confirmed';
    assert.deepEqual(response.body, { ...order, status }, response.label);
  }
  assert.deepEqual(expectStatus(await checkout(token, 'tok_ok', attemptKey), 200), order);
  assert.deepEqual(await findCharge(order.number), { amount: '64.86', status: 'approved' });
});

test('deux sessions de la même carte : le solde ne se dépense qu\'une fois', async () => {
  const code = codeFor('fiftyCards', 'checkout.two-sessions-one-balance');
  const tokens = [await openSession(code), await openSession(code)];
  for (const token of tokens) {
    const cart = expectStatus(await putCart(token, OVER_FIFTY.cart), 200);
    assert.equal(cart.giftAmount, '50.00');
  }
  const responses = await Promise.all(tokens.map((token) => checkout(token)));
  const orders = responses.map((response) => expectStatus(response, 201));
  assert.notEqual(orders[0].number, orders[1].number);
  assert.deepEqual(
    orders.map((order) => [order.giftAmount, order.creditAmount]).sort(),
    [['0.00', '114.86'], ['50.00', '64.86']],
  );
  for (const order of orders) {
    assert.deepEqual(await findCharge(order.number), { amount: order.creditAmount, status: 'approved' });
  }
  assert.equal(await balanceOf(code), '0.00');
});

test("commande inconnue ou d'une autre session de la même carte : 404", async () => {
  const code = codeFor('fiftyCards', 'checkout.other-session');
  const owner = await openSession(code);
  const other = await openSession(code);
  expectStatus(await putCart(owner, [[1, 1]]), 200);
  const { number } = expectStatus(await checkout(owner), 201);
  expectStatus(await api('GET', `/orders/${number}`, { token: owner }), 200);
  expectError(await api('GET', `/orders/${number}`, { token: other }), 404, 'order_not_found');
  expectError(await api('GET', `/orders/${number}x`, { token: owner }), 404, 'order_not_found');
  expectError(await api('GET', '/orders/INCONNU', { token: owner }), 404, 'order_not_found');
  expectError(await api('GET', `/orders/${'9'.repeat(64)}`, { token: owner }), 404, 'order_not_found');
});

test('le rejeu rend la première commande, même si le panier a changé depuis', async () => {
  const token = await openSession(codeFor('emptyCards', 'checkout.replay-after-cart-change'));
  expectStatus(await putCart(token, [[1, 1]]), 200);
  const attemptKey = newAttemptKey();
  const order = expectStatus(await checkout(token, 'tok_ok', attemptKey), 201);
  expectStatus(await putCart(token, [[2, 7]]), 200);
  assert.deepEqual(expectStatus(await checkout(token, 'tok_declined', attemptKey), 200), order);
  const next = expectStatus(await checkout(token), 201);
  assert.notEqual(next.number, order.number);
  assert.equal(next.total, '32.17');
});

test('la même clé dans deux sessions fait deux commandes', async () => {
  const code = codeFor('emptyCards', 'checkout.same-key-in-two-sessions');
  const attemptKey = newAttemptKey();
  const numbers = new Set();
  for (const token of [await openSession(code), await openSession(code)]) {
    expectStatus(await putCart(token, [[1, 1]]), 200);
    numbers.add(expectStatus(await checkout(token, 'tok_ok', attemptKey), 201).number);
  }
  assert.equal(numbers.size, 2);
});

test('le calcul SQL de la commande concorde avec celui de PUT /cart', async () => {
  const token = await openSession(codeFor('emptyCards', 'checkout.pricing'));
  assert.equal(pricingCases.length, 13);
  for (const pricing of pricingCases) {
    const expected = {
      subtotal: pricing.subtotal,
      taxes: taxes(pricing.tax1, pricing.tax2),
      total: pricing.total,
      giftAmount: '0.00',
      creditAmount: pricing.total,
    };
    const cart = expectStatus(await putCart(token, pricing.lines.map((line) => [line.productId, line.quantity])), 200);
    const order = expectStatus(await checkout(token), 201);
    const amountsOf = ({ subtotal, taxes: lines, total, giftAmount, creditAmount }) =>
      ({ subtotal, taxes: lines, total, giftAmount, creditAmount });
    assert.deepEqual(amountsOf(cart), expected, pricing.name);
    assert.deepEqual(amountsOf(order), expected, pricing.name);
    assert.deepEqual(order.lines, pricing.lines, pricing.name);
  }
});

test('panier jamais rempli, ou vidé : 409 cart_empty', async () => {
  const token = await openSession(codeFor('emptyCards', 'checkout.cart-empty'));
  expectError(await checkout(token), 409, 'cart_empty');
  expectStatus(await putCart(token, [[1, 1]]), 200);
  expectStatus(await putCart(token, []), 200);
  expectError(await checkout(token), 409, 'cart_empty');
});

test('produit retiré depuis la mise au panier : 422', async () => {
  expectError(await checkout(fixtures.staleCartToken), 422, 'product_unavailable');
});

test("une session de bon ne peut pas commander", async () => {
  const token = await openSession(codeFor('vouchers', 'checkout.voucher-session'));
  expectError(await checkout(token), 409, 'wrong_session_kind');
});

test('POST /checkout : entrées invalides, sans créer de commande', async () => {
  const token = await openSession(codeFor('emptyCards', 'checkout.validation'));
  expectStatus(await putCart(token, [[1, 1]]), 200);
  const valid = { attemptKey: newAttemptKey(), paymentToken: 'tok_ok' };
  const invalidBodies = [
    {},
    [],
    { paymentToken: 'tok_ok' },
    { attemptKey: valid.attemptKey },
    { ...valid, attemptKey: 'abcdefg' },
    { ...valid, attemptKey: 'a'.repeat(65) },
    { ...valid, attemptKey: 'abcd efgh' },
    { ...valid, attemptKey: 'abcdéfgh' },
    { ...valid, attemptKey: 'abcdefgh\n' },
    { ...valid, attemptKey: 12345678 },
    { ...valid, paymentToken: '' },
    { ...valid, paymentToken: 't'.repeat(65) },
    { ...valid, paymentToken: 42 },
    { ...valid, paymentToken: null },
  ];
  for (const body of invalidBodies) {
    expectError(await api('POST', '/checkout', { token, body }), 400, 'invalid_request');
  }
  // La clé n'a servi à rien jusqu'ici : 201, pas 200.
  expectStatus(await api('POST', '/checkout', { token, body: valid }), 201);
});
