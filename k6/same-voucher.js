// Cinquante réservations simultanées du même bon : une seule doit réussir.
import { bookingMs, call, openSessions, summary, trendStats, vouchers, waitUntil } from './lib/common.js'

const clients = Number(__ENV.CLIENTS || 50)
export const options = {
  summaryTrendStats: trendStats, setupTimeout: '120s',
  scenarios: { bookings: { executor: 'per-vu-iterations', vus: clients, iterations: 1, maxDuration: '60s' } },
  thresholds: { unexpected_errors: ['rate==0'], 'outcomes{op:booking,status:201}': ['count==1'], 'outcomes{op:booking,status:409}': [`count==${clients - 1}`] },
}
export const setup = () => ({ tokens: openSessions(Array(clients).fill(vouchers[Math.floor(Math.random() * vouchers.length)])), start: Date.now() + 1500 })
export default function ({ tokens, start }) {
  waitUntil(start)
  call('POST', '/bookings', { token: tokens[__VU - 1], body: {}, op: 'booking', expected: [201, 409], trend: bookingMs, timeout: '30s' })
}
export const handleSummary = summary('same-voucher')
