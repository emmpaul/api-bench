import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, codeFor, enterCode, expectError, expectStatus, fixtures, openSession } from './support.mjs';

const book = (token, body = {}) => api('POST', '/bookings', { token, body });

function expectBooking(booking, date) {
  assert.deepEqual(Object.keys(booking).sort(), ['date', 'number', 'supplierCode']);
  assert.equal(typeof booking.number, 'string');
  assert.match(booking.number, /\S/);
  assert.equal(typeof booking.supplierCode, 'string');
  assert.match(booking.supplierCode, /\S/);
  assert.equal(booking.date, date);
}

test('réservation sans date, puis rejeu par la même session', async () => {
  const token = await openSession(codeFor('vouchers', 'bookings.without-date'));
  // Une date null vaut une date absente.
  const booking = expectStatus(await book(token, { date: null }), 201);
  expectBooking(booking, null);
  assert.deepEqual(expectStatus(await book(token), 200), booking);
});

test('réservation avec date, rendue telle quelle', async () => {
  const token = await openSession(codeFor('vouchers', 'bookings.with-date'));
  const booking = expectStatus(await book(token, { date: fixtures.bookingDate }), 201);
  expectBooking(booking, fixtures.bookingDate);
  assert.deepEqual(expectStatus(await book(token, { date: fixtures.bookingDate }), 200), booking);
});

test('date où le bon n\'est pas valide : 409, et le bon reste libre', async () => {
  const token = await openSession(codeFor('vouchers', 'bookings.invalid-date'));
  expectError(await book(token, { date: fixtures.bookingInvalidDate }), 409, 'voucher_already_booked');
  expectBooking(expectStatus(await book(token, { date: fixtures.bookingDate }), 201), fixtures.bookingDate);
});

test('deux sessions du même bon en même temps : une seule réserve', async () => {
  const code = codeFor('vouchers', 'bookings.two-sessions');
  const tokens = [await openSession(code), await openSession(code)];
  const responses = await Promise.all(tokens.map((token) => book(token)));
  const winner = responses.findIndex((response) => response.status === 201);
  assert.notEqual(winner, -1, responses.map((response) => response.label).join('\n'));
  const loser = 1 - winner;
  expectError(responses[loser], 409, 'voucher_already_booked');
  // Chacune garde sa réponse ensuite.
  assert.deepEqual(expectStatus(await book(tokens[winner]), 200), responses[winner].body);
  expectError(await book(tokens[loser]), 409, 'voucher_already_booked');
});

test('cinq envois simultanés de la même session : une seule réservation', async () => {
  const token = await openSession(codeFor('vouchers', 'bookings.same-session-in-parallel'));
  const responses = await Promise.all(Array.from({ length: 5 }, () => book(token)));
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [200, 200, 200, 200, 201],
    responses.map((response) => response.label).join('\n'),
  );
  for (const response of responses) assert.deepEqual(response.body, responses[0].body);
});

test('quatre bons réservés en même temps : quatre numéros et quatre codes différents', async () => {
  const uses = ['bookings.distinct-1', 'bookings.distinct-2', 'bookings.distinct-3', 'bookings.distinct-4'];
  const tokens = await Promise.all(uses.map((use) => openSession(codeFor('vouchers', use))));
  const bookings = (await Promise.all(tokens.map((token) => book(token)))).map((response) => expectStatus(response, 201));
  assert.equal(new Set(bookings.map((booking) => booking.number)).size, 4);
  assert.equal(new Set(bookings.map((booking) => booking.supplierCode)).size, 4);
});

test('plus aucun code chez le fournisseur', async () => {
  const token = await openSession(fixtures.noCodeVoucherCode);
  expectError(await book(token), 409, 'no_code_available');
});

test('un bon réservé ne rouvre pas de session', async () => {
  const code = codeFor('vouchers', 'bookings.reopen');
  const token = await openSession(code);
  // Une session ouverte sans réserver ne consomme pas le bon.
  await openSession(code);
  expectStatus(await book(token), 201);
  expectError(await enterCode(code), 403, 'code_refused');
});

test('une session de carte ne réserve pas', async () => {
  const token = await openSession(codeFor('emptyCards', 'bookings.card-session'));
  expectError(await book(token), 409, 'wrong_session_kind');
});

test('POST /bookings : dates invalides, sans consommer le bon', async () => {
  const token = await openSession(codeFor('vouchers', 'bookings.validation'));
  for (const date of ['hier', '', '2026-02-30', '2026-2-3', '2026-02-03T00:00:00Z', 20260203, true]) {
    expectError(await book(token, { date }), 400, 'invalid_request');
  }
  expectError(await book(token, []), 400, 'invalid_request');
  expectStatus(await book(token), 201);
});
