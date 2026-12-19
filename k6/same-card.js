// Cinquante achats simultanés sur la même carte. Le solde n'en couvre qu'une partie, le reste passe au paiement.
import { attemptKey, call, cards, checkout, openSessions, summary, trendStats, waitUntil } from './lib/common.js'

const clients = Number(__ENV.CLIENTS || 50)
export const options = {
  summaryTrendStats: trendStats, setupTimeout: '120s',
  scenarios: { purchases: { executor: 'per-vu-iterations', vus: clients, iterations: 1, maxDuration: '90s' } },
  thresholds: { unexpected_errors: ['rate<0.01'], 'outcomes{op:checkout,status:201}': ['count>=0'], 'outcomes{op:checkout,status:202}': ['count>=0'], 'outcomes{op:checkout,status:402}': ['count>=0'] },
}
export function setup() {
  const card = cards[Math.floor(Math.random() * cards.length)]
  const tokens = openSessions(Array(clients).fill(card.code))
  for (const token of tokens) call('PUT', '/cart', { token, body: { lines: [{ productId: 7, quantity: 1 }] }, op: 'cart' })
  return { tokens, start: Date.now() + 1500 }
}
export default function ({ tokens, start }) {
  waitUntil(start)
  checkout(tokens[__VU - 1], attemptKey())
}
export const handleSummary = summary('same-card')
