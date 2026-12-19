import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  api, balanceOf, checkout, CHECKOUT_MODE, codeFor, expectError, expectStatus, findCharge, newAttemptKey,
  openSession, OVER_FIFTY, putCart,
} from './support.mjs';

const RECOVERY_DEADLINE_MS = 40_000;

// L'app abandonne après 3 s ; le service de paiement, lui, retient sa réponse 10 s.
function expectGaveUpAfterThreeSeconds(response) {
  assert.ok(
    response.elapsedMs >= 2_800 && response.elapsedMs < 6_000,
    `réponse en ${Math.round(response.elapsedMs)} ms, environ 3000 attendues`,
  );
}

test('délai dépassé mais encaissé : la commande est confirmée', async () => {
  const code = codeFor('fiftyCards', 'timeouts.charged');
  const token = await openSession(code);
  expectStatus(await putCart(token, OVER_FIFTY.cart), 200);

  const attemptKey = newAttemptKey();
  const response = await checkout(token, 'tok_timeout_charged', attemptKey);
  const order = expectStatus(response, 201);
  expectGaveUpAfterThreeSeconds(response);
  assert.deepEqual(order, { number: order.number, status: 'confirmed', ...OVER_FIFTY.order });
  assert.deepEqual(await findCharge(order.number), { amount: '64.86', status: 'approved' });
  assert.deepEqual(expectStatus(await checkout(token, 'tok_ok', attemptKey), 200), order);
  assert.equal(await balanceOf(code), '0.00');
});

test('délai dépassé et rien encaissé, mode hold : 202, puis la reprise refuse et rend le solde', {
  skip: CHECKOUT_MODE !== 'hold' && 'mode lock',
}, async () => {
  const code = codeFor('fiftyCards', 'timeouts.lost');
  const token = await openSession(code);
  expectStatus(await putCart(token, OVER_FIFTY.cart), 200);

  const attemptKey = newAttemptKey();
  const response = await checkout(token, 'tok_timeout_lost', attemptKey);
  const pending = expectStatus(response, 202);
  expectGaveUpAfterThreeSeconds(response);
  assert.deepEqual(pending, { number: pending.number, status: 'pending', ...OVER_FIFTY.order });

  // Tant que l'issue est inconnue : même réponse au rejeu, solde retenu.
  assert.deepEqual(expectStatus(await checkout(token, 'tok_timeout_lost', attemptKey), 202), pending);
  assert.equal(await balanceOf(code), '0.00');

  const readOrder = async () => expectStatus(await api('GET', `/orders/${pending.number}`, { token }), 200);
  const deadline = Date.now() + RECOVERY_DEADLINE_MS;
  let order = await readOrder();
  assert.deepEqual(order, pending);
  while (order.status === 'pending' && Date.now() < deadline) {
    await sleep(1_000);
    order = await readOrder();
  }
  assert.deepEqual(order, { ...pending, status: 'declined' });
  assert.equal(await balanceOf(code), '50.00');
  expectError(await checkout(token, 'tok_ok', attemptKey), 402, 'payment_declined');
  assert.equal(await findCharge(pending.number), null);
});

test('délai dépassé et rien encaissé, mode lock : refus immédiat, solde intact', {
  skip: CHECKOUT_MODE !== 'lock' && 'mode hold',
}, async () => {
  const code = codeFor('fiftyCards', 'timeouts.lost');
  const token = await openSession(code);
  expectStatus(await putCart(token, OVER_FIFTY.cart), 200);

  const attemptKey = newAttemptKey();
  const response = await checkout(token, 'tok_timeout_lost', attemptKey);
  expectError(response, 402, 'payment_declined');
  expectGaveUpAfterThreeSeconds(response);
  assert.equal(await balanceOf(code), '50.00');
  expectError(await checkout(token, 'tok_ok', attemptKey), 402, 'payment_declined');
  assert.equal(await balanceOf(code), '50.00');
});
