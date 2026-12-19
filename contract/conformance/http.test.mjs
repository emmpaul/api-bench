import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, expectError, expectStatus, fixtures, openSession } from './support.mjs';

const PROTECTED_ROUTES = [
  ['GET', '/products', undefined],
  ['GET', '/products/1', undefined],
  ['PUT', '/cart', { lines: [] }],
  ['POST', '/checkout', { attemptKey: 'conformite-401', paymentToken: 'tok_ok' }],
  ['GET', '/orders/INCONNU', undefined],
  ['POST', '/bookings', {}],
];

test('GET /ping répond sans jeton', async () => {
  assert.deepEqual(expectStatus(await api('GET', '/ping'), 200), { status: 'ok' });
});

for (const [method, path, body] of PROTECTED_ROUTES) {
  test(`${method} ${path} : jeton absent, mal formé, inconnu ou expiré`, async () => {
    expectError(await api(method, path, { body }), 401, 'invalid_session');
    expectError(
      await api(method, path, { body, headers: { Authorization: 'Basic aW5jb25udTppbmNvbm51' } }),
      401,
      'invalid_session',
    );
    expectError(await api(method, path, { body, token: 'jeton-inconnu' }), 401, 'invalid_session');
    expectError(await api(method, path, { body, token: fixtures.expiredToken }), 401, 'invalid_session');
  });
}

test('le jeton est vérifié avant les paramètres et le corps', async () => {
  const token = 'jeton-inconnu';
  expectError(await api('GET', '/products?sort=foo', { token }), 401, 'invalid_session');
  expectError(await api('GET', '/products/abc', { token }), 401, 'invalid_session');
  expectError(await api('PUT', '/cart', { token, body: { lines: 'non' } }), 401, 'invalid_session');
  expectError(await api('POST', '/checkout', { token, body: {} }), 401, 'invalid_session');
  expectError(await api('POST', '/bookings', { token, body: { date: 'hier' } }), 401, 'invalid_session');
  expectError(await api('PUT', '/cart', { token, rawBody: '{"lines":' }), 401, 'invalid_session');
});

test('un bon jeton suivi de caractères en trop est inconnu', async () => {
  // Un paramètre SQL trop court tronque sans erreur, et le jeton redevient bon.
  const token = await openSession(fixtures.cards[0].code);
  expectStatus(await api('GET', '/products/1', { token }), 200);
  for (const suffix of ['x', 'x'.repeat(300)]) {
    expectError(await api('GET', '/products/1', { token: token + suffix }), 401, 'invalid_session');
  }
});

test('un JSON mal formé donne 400', async () => {
  const headers = { 'X-Client-Key': 'conformite-json' };
  expectError(await api('POST', '/sessions', { headers, rawBody: '{"code":' }), 400, 'invalid_request');
  const token = await openSession(fixtures.cards[0].code);
  expectError(await api('PUT', '/cart', { token, rawBody: '{"lines":' }), 400, 'invalid_request');
  expectError(await api('POST', '/checkout', { token, rawBody: 'non' }), 400, 'invalid_request');
});
