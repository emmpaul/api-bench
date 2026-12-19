import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  api, codeFor, enterCode, expectError, expectStatus, fixtures, newClientKey, newUnknownCode,
} from './support.mjs';

const SESSION_KEYS = ['balance', 'expiresAt', 'kind', 'token'];

test('une carte ouvre une session et montre son solde', async () => {
  const cards = fixtures.cards.slice(0, 8);
  assert.equal(cards.length, 8);
  const tokens = new Set();
  for (const { code, balance } of cards) {
    const session = expectStatus(await enterCode(code), 201);
    assert.deepEqual(Object.keys(session).sort(), SESSION_KEYS);
    assert.equal(session.kind, 'card');
    assert.equal(session.balance, balance);
    assert.match(session.token, /^\S{16,64}$/);
    tokens.add(session.token);
  }
  assert.equal(tokens.size, 8);
});

test('une carte vide a un solde de "0.00"', async () => {
  const session = expectStatus(await enterCode(codeFor('emptyCards', 'cart.pricing')), 201);
  assert.equal(session.balance, '0.00');
});

test('un bon ouvre une session sans solde', async () => {
  const session = expectStatus(await enterCode(codeFor('vouchers', 'sessions.voucher')), 201);
  assert.deepEqual(Object.keys(session).sort(), SESSION_KEYS);
  assert.equal(session.kind, 'voucher');
  assert.equal(session.balance, null);
});

test('expiresAt est un instant ISO 8601 avec décalage, à la bonne heure', async () => {
  const { expiresAt } = expectStatus(await enterCode(fixtures.cards[0].code), 201);
  assert.match(expiresAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  const minutesLeft = (Date.parse(expiresAt) - Date.now()) / 60_000;
  // Une session dure 120 minutes. Deux de marge : une erreur de fuseau se compte en heures.
  assert.ok(minutesLeft > 118 && minutesLeft < 122, `${minutesLeft} minutes restantes, 120 attendues`);
});

test('la date demandée décide de la validité du code', async () => {
  const { code, validDate, invalidDate } = fixtures.datedCard;
  expectError(await enterCode(code, { date: invalidDate }), 403, 'code_refused');
  assert.equal(expectStatus(await enterCode(code, { date: validDate }), 201).kind, 'card');
});

test('une date null vaut une date absente', async () => {
  assert.equal(expectStatus(await enterCode(fixtures.cards[0].code, { date: null }), 201).kind, 'card');
});

test('inconnu, inactif, expiré, en double, bon déjà utilisé : exactement la même réponse', async () => {
  const unknown = await enterCode(newUnknownCode());
  expectError(unknown, 403, 'code_refused');
  const refusedCodes = ['inactiveCode', 'expiredCode', 'duplicateCardCode', 'duplicateVoucherCode', 'usedVoucherCode'];
  for (const name of refusedCodes) {
    const refused = await enterCode(fixtures[name]);
    assert.equal(refused.status, 403, `${name} : ${refused.label}`);
    assert.equal(refused.text, unknown.text, name);
  }
});

test('une entrée invalide donne 400', async () => {
  const headers = { 'X-Client-Key': newClientKey() };
  const invalidBodies = [
    {},
    { code: '' },
    { code: 'A'.repeat(41) },
    { code: 12345 },
    { code: null },
    { code: ['UNKNOWN'] },
    { code: 'UNKNOWN', date: 'hier' },
    { code: 'UNKNOWN', date: '2026-02-30' },
    { code: 'UNKNOWN', date: '2026-2-3' },
    { code: 'UNKNOWN', date: '2026-02-03T00:00:00Z' },
    { code: 'UNKNOWN', date: 20260203 },
    [],
  ];
  for (const body of invalidBodies) {
    expectError(await api('POST', '/sessions', { headers, body }), 400, 'invalid_request');
  }
});

test("X-Client-Key est obligatoire, de 1 à 64 caractères", async () => {
  const { code } = fixtures.cards[1];
  expectError(await api('POST', '/sessions', { body: { code } }), 400, 'invalid_request');
  expectError(await enterCode(code, { clientKey: '' }), 400, 'invalid_request');
  expectError(await enterCode(code, { clientKey: 'k'.repeat(65) }), 400, 'invalid_request');
  const longestKey = newClientKey().padEnd(64, 'k');
  assert.equal(expectStatus(await enterCode(code, { clientKey: longestKey }), 201).kind, 'card');
});

test('un code inconnu de 40 caractères est refusé, pas invalide', async () => {
  expectError(await enterCode(newUnknownCode().padEnd(40, 'X')), 403, 'code_refused');
});

function expectLimited(response) {
  expectError(response, 429, 'too_many_attempts');
  const retryAfter = response.headers.get('retry-after');
  assert.match(retryAfter ?? '', /^\d{1,2}$/);
  assert.ok(Number(retryAfter) >= 1 && Number(retryAfter) <= 60, `Retry-After : ${retryAfter}`);
}

test('dix essais ratés par client, puis 429, même avec un bon code', async () => {
  const clientKey = newClientKey();
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    expectError(await enterCode(newUnknownCode(), { clientKey }), 403, 'code_refused');
  }
  expectLimited(await enterCode(newUnknownCode(), { clientKey }));
  const { code } = fixtures.cards[2];
  expectLimited(await enterCode(code, { clientKey }));
  // Un autre client n'est pas touché.
  expectStatus(await enterCode(code), 201);
});

test('cinq essais ratés par code, puis 429, même depuis un autre client', async () => {
  const code = newUnknownCode();
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    expectError(await enterCode(code), 403, 'code_refused');
  }
  expectLimited(await enterCode(code));
});

test('une entrée réussie ne compte pas comme un essai raté', async () => {
  const code = codeFor('fiftyCards', 'sessions.success-not-counted');
  const clientKey = newClientKey();
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    expectStatus(await enterCode(code, { clientKey }), 201);
  }
});
