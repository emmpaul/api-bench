// Chaque route, un utilisateur.
import { attemptKey, call, cards, checkout, checkoutMs, bookingMs, enterMs, openSessions, summary, trendStats, vouchers } from './lib/common.js'

export const options = { summaryTrendStats: trendStats, vus: 1, iterations: Number(__ENV.ITERATIONS || 5), thresholds: { unexpected_errors: ['rate==0'] } }
export const setup = () => ({ offset: Math.floor(Math.random() * 10000) })
export default function ({ offset }) {
  call('GET', '/ping', { op: 'ping' })
  call('GET', '/categories', { op: 'categories' })
  const session = call('POST', '/sessions', { body: { code: cards[offset + __ITER].code }, headers: { 'X-Client-Key': `smoke-${__ITER}` }, op: 'enter', expected: [201], trend: enterMs })
  const token = session.json('token')
  call('GET', '/products', { token, op: 'list_name' })
  call('GET', '/products?sort=price', { token, op: 'list_price' })
  call('GET', '/products/1', { token, op: 'detail' })
  call('PUT', '/cart', { token, body: { lines: [{ productId: 2, quantity: 1 }] }, op: 'cart' })
  checkout(token, attemptKey())
  const [voucher] = openSessions([vouchers[offset + __ITER]])
  call('POST', '/bookings', { token: voucher, body: {}, op: 'booking', expected: [201], trend: bookingMs })
}
export const handleSummary = summary('smoke')
