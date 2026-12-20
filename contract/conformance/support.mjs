import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const BASE_URL = (process.env.BASE_URL ?? 'http://localhost:5011').replace(/\/$/, '');
const PAYMENT_URL = (process.env.PAYMENT_URL ?? 'http://localhost:5100').replace(/\/$/, '');
const REQUEST_TIMEOUT_MS = 20_000;

export const CHECKOUT_MODE = process.env.CHECKOUT_MODE ?? 'hold';
assert.ok(['hold', 'lock'].includes(CHECKOUT_MODE), `CHECKOUT_MODE inconnu : ${CHECKOUT_MODE}`);

export const fixtures = readFixtures(process.env.FIXTURES ?? new URL('./fixtures.json', import.meta.url));

export const pricingCases = JSON.parse(
  readFileSync(new URL('../pricing-cases.json', import.meta.url), 'utf8'),
).cases;

export const RESERVED_NAMES = {
  1: 'Conformité Figue',
  2: 'Conformité Amande',
  3: 'Conformité Citron 50% zeste',
  4: 'Conformité Banane 50 zeste',
  5: 'Conformité Dune_sel',
  6: 'Conformité Eau Dune sel',
  7: 'Conformité Gelée [abc] rose',
  8: 'Conformité Huile',
  9: 'Conformité Ivoire',
  10: 'Conformité Jasmin',
  11: 'Conformité Kiwi',
  12: 'Conformité Kiwi',
};

const USES = {
  fiftyCards: [
    'sessions.success-not-counted',
    'cart.gift',
    'checkout.confirmed',
    'checkout.gift-only',
    'checkout.declined',
    'checkout.same-key-in-parallel',
    'checkout.two-sessions-one-balance',
    'checkout.other-session',
    'timeouts.charged',
    'timeouts.lost',
  ],
  emptyCards: [
    'cart.pricing',
    'cart.validation',
    'checkout.pricing',
    'checkout.replay-after-cart-change',
    'checkout.same-key-in-two-sessions',
    'checkout.validation',
    'checkout.cart-empty',
    'bookings.card-session',
  ],
  vouchers: [
    'sessions.voucher',
    'cart.voucher-session',
    'checkout.voucher-session',
    'bookings.without-date',
    'bookings.with-date',
    'bookings.invalid-date',
    'bookings.two-sessions',
    'bookings.same-session-in-parallel',
    'bookings.validation',
    'bookings.reopen',
    'bookings.distinct-1',
    'bookings.distinct-2',
    'bookings.distinct-3',
    'bookings.distinct-4',
  ],
};

function readFixtures(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    throw new Error(`Données de test absentes (${path}) : les générer avec le script de base.`);
  }
  return JSON.parse(text);
}

export function codeFor(pool, use) {
  const index = USES[pool].indexOf(use);
  assert.notEqual(index, -1, `${use} n'est pas déclaré dans USES.${pool}`);
  const code = fixtures[pool][index];
  assert.equal(typeof code, 'string', `fixtures.${pool} est trop court pour ${use}`);
  return code;
}

export async function api(method, path, { token, headers = {}, body, rawBody } = {}) {
  const allHeaders = { Accept: 'application/json', ...headers };
  if (token !== undefined) allHeaders.Authorization = `Bearer ${token}`;
  const payload = rawBody ?? (body === undefined ? undefined : JSON.stringify(body));
  if (payload !== undefined) allHeaders['Content-Type'] = 'application/json';

  const startedAt = performance.now();
  const response = await fetch(BASE_URL + path, {
    method,
    headers: allHeaders,
    body: payload,
    redirect: 'manual',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await response.text();
  const elapsedMs = performance.now() - startedAt;

  const label = `${method} ${path} -> ${response.status} ${text.slice(0, 300)}`;
  assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/, `Type de contenu : ${label}`);
  return { status: response.status, headers: response.headers, text, body: JSON.parse(text), elapsedMs, label };
}

export function expectStatus(response, status) {
  assert.equal(response.status, status, response.label);
  return response.body;
}

export function expectError(response, status, code) {
  assert.equal(response.status, status, response.label);
  assert.deepEqual(Object.keys(response.body).sort(), ['error', 'message'], response.label);
  assert.equal(response.body.error, code, response.label);
  assert.equal(typeof response.body.message, 'string', response.label);
}

export function query(params) {
  return new URLSearchParams(params).toString();
}

export const newClientKey = () => `conf-${randomUUID()}`;
export const newUnknownCode = () => `UNKNOWN-${randomBytes(10).toString('hex')}`;
export const newAttemptKey = () => randomUUID();

export function enterCode(code, { clientKey = newClientKey(), ...body } = {}) {
  return api('POST', '/sessions', { headers: { 'X-Client-Key': clientKey }, body: { code, ...body } });
}

export async function openSession(code) {
  return expectStatus(await enterCode(code), 201).token;
}

export async function balanceOf(code) {
  return expectStatus(await enterCode(code), 201).balance;
}

export function putCart(token, lines) {
  return api('PUT', '/cart', {
    token,
    body: { lines: lines.map(([productId, quantity]) => ({ productId, quantity })) },
  });
}

export function checkout(token, paymentToken = 'tok_ok', attemptKey = newAttemptKey()) {
  return api('POST', '/checkout', { token, body: { attemptKey, paymentToken } });
}

export function taxes(tax1, tax2) {
  return [
    { code: 'T1', rate: '0.06000', amount: tax1 },
    { code: 'T2', rate: '0.08875', amount: tax2 },
  ];
}

export const OVER_FIFTY = {
  cart: [[4, 1]],
  order: {
    lines: [{ productId: 4, quantity: 1, unitPrice: '99.99', lineTotal: '99.99' }],
    subtotal: '99.99',
    taxes: taxes('6.00', '8.87'),
    total: '114.86',
    giftAmount: '50.00',
    creditAmount: '64.86',
  },
};

export function expectOrderNumber(number) {
  assert.equal(typeof number, 'string');
  assert.match(number, /^\S{1,20}$/);
}

export async function findCharge(orderNumber) {
  const response = await fetch(`${PAYMENT_URL}/charges/${encodeURIComponent(orderNumber)}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = await response.json();
  if (response.status === 404) return null;
  assert.equal(response.status, 200);
  return { amount: body.amount, status: body.status };
}
