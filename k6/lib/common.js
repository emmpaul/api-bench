// Outils communs des scripts k6. BASE_URL désigne l'app, OUT le fichier du résumé.
import http from 'k6/http'
import { SharedArray } from 'k6/data'
import { Counter, Rate, Trend } from 'k6/metrics'
import { sleep } from 'k6'

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:5011'
export const CARD_POOL = Number(__ENV.CARD_POOL || 20000)

const load = (name) => JSON.parse(open('../data/pool.json'))[name]
export const cards = new SharedArray('cards', () => load('cards'))
export const vouchers = new SharedArray('vouchers', () => load('vouchers'))
// Les seuils regardent chaque étape à part : une moyenne sur tout le test cacherait la rupture.
export const readMs = new Trend('read_ms', true)
export const enterMs = new Trend('enter_ms', true)
export const checkoutMs = new Trend('checkout_ms', true)
export const bookingMs = new Trend('booking_ms', true)
export const unexpected = new Rate('unexpected_errors')
export const outcomes = new Counter('outcomes')

export const trendStats = ['avg', 'min', 'med', 'p(95)', 'p(99)', 'max', 'count']
export const random = (n) => Math.floor(Math.random() * n)
export const pick = (list) => list[random(list.length)]
// Les réserves 1 à 1000 servent à la conformité et aux tests ciblés.
export const pickCard = () => cards[random(Math.min(CARD_POOL, cards.length))]

/** Envoie une requête et note si son statut est attendu. Un refus métier attendu n'est pas une erreur. */
export function call(method, path, { token, body, headers = {}, op, expected = [200], trend = readMs, timeout = '15s', tags = {} }) {
  const params = { headers: { ...headers }, timeout, tags: { op, ...tags }, responseCallback: http.expectedStatuses(...expected) }
  if (token) params.headers.Authorization = `Bearer ${token}`
  if (body !== undefined) params.headers['Content-Type'] = 'application/json'
  const response = http.request(method, BASE_URL + path, body === undefined ? null : JSON.stringify(body), params)
  const ok = expected.includes(response.status)
  unexpected.add(!ok, { op, ...tags })
  trend.add(response.timings.duration, { op, ...tags })
  outcomes.add(1, { op, status: String(response.status), ...tags })
  return response
}

let sequence = 0
export const clientKey = () => `k6-${__VU}-${__ITER}-${sequence++}`
export const attemptKey = () => `a-${Date.now()}-${__VU}-${sequence++}-${random(1e9)}`

export function enterCode(code, tags) {
  return call('POST', '/sessions', { body: { code }, headers: { 'X-Client-Key': clientKey() }, op: 'enter', expected: [201], trend: enterMs, tags })
}

/** Ouvre des sessions avant le test. Échoue tout de suite si l'app ne répond pas comme prévu. */
export function openSessions(codes) {
  return codes.map((code, i) => {
    const response = http.post(`${BASE_URL}/sessions`, JSON.stringify({ code }), { headers: { 'Content-Type': 'application/json', 'X-Client-Key': `setup-${i}` }, tags: { op: 'setup' }, timeout: '60s' })
    if (response.status !== 201) throw new Error(`Session refusée pendant la préparation : ${response.status} ${response.body}`)
    return response.json('token')
  })
}

const KEYWORDS = ['moderne', 'Lampe', 'compacte', 'Chaise', 'ronde']
/** Une lecture au hasard, dans les proportions d'une visite : surtout des listes. */
export function browse(token, tags = {}, timeout = '15s') {
  const r = Math.random()
  const read = (op, path, withToken = true) => call('GET', path, { token: withToken ? token : undefined, op, tags, timeout })
  if (r < 0.05) return read('categories', '/categories', false)
  if (r < 0.35) return read('list_name', `/products?page=${1 + random(5)}`)
  if (r < 0.55) return read('list_category', `/products?category=${1 + random(2)}`)
  if (r < 0.70) return read('search', `/products?q=${pick(KEYWORDS)}`)
  if (r < 0.80 && __ENV.PRICE_SORT !== 'off') {
    const min = 10 + random(50)
    return read('list_price', `/products?sort=${pick(['price', '-price'])}&minPrice=${min}&maxPrice=${min + 40}`)
  }
  return read('detail', `/products/${1 + random(12)}`)
}

/** Entrée de code, panier, achat, reçu. */
export function purchase(code, tags = {}) {
  const session = enterCode(code, tags)
  if (session.status !== 201) return null
  const token = session.json('token')
  const lines = [{ productId: 1 + random(5), quantity: 1 + random(3) }, { productId: 7 + random(6), quantity: 1 + random(4) }]
  const cart = call('PUT', '/cart', { token, body: { lines }, op: 'cart', tags })
  if (cart.status !== 200) return null
  return checkout(token, attemptKey(), tags)
}

export function checkout(token, key, tags = {}) {
  const response = call('POST', '/checkout', { token, body: { attemptKey: key, paymentToken: 'k6' }, op: 'checkout', expected: [200, 201, 202, 402], trend: checkoutMs, timeout: '30s', tags })
  if (response.status === 201) call('GET', `/orders/${response.json('number')}`, { token, op: 'order', tags })
  return response
}

export function book(code, tags = {}) {
  const session = call('POST', '/sessions', { body: { code }, headers: { 'X-Client-Key': clientKey() }, op: 'enter', expected: [201, 403], trend: enterMs, tags })
  if (session.status !== 201) return
  call('POST', '/bookings', { token: session.json('token'), body: {}, op: 'booking', expected: [201, 409], trend: bookingMs, tags })
}

/** Attend l'instant commun donné par setup(), pour que les envois partent vraiment ensemble. */
export function waitUntil(instant) {
  const delay = (instant - Date.now()) / 1000
  if (delay > 0) sleep(delay)
}

export function summary(name) {
  return (data) => {
    const out = __ENV.OUT || `results/raw/k6-${name}.json`
    return { [out]: JSON.stringify(data, null, 1) }
  }
}
