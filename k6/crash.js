// Achats pendant que l'app est tuée puis relancée (par scripts/campaign.mjs). Après une erreur réseau,
// le client renvoie la MÊME clé de tentative, comme le ferait une page qui se recharge.
import { attemptKey, call, cards, openSessions, random, summary, trendStats, checkoutMs } from './lib/common.js'
import { Counter } from 'k6/metrics'
import { sleep } from 'k6'
import exec from 'k6/execution'

const seconds = Number(__ENV.SECONDS || 20)
const finals = new Counter('final_outcomes')
export const options = {
  summaryTrendStats: trendStats, setupTimeout: '120s',
  scenarios: { purchases: { executor: 'constant-arrival-rate', rate: Number(__ENV.RATE || 20), timeUnit: '1s', duration: `${seconds}s`, preAllocatedVUs: 100, maxVUs: 400, gracefulStop: '45s' } },
  thresholds: Object.fromEntries(['confirmed', 'declined', 'pending', 'cart_lost'].map((result) => [`final_outcomes{result:${result}}`, ['count>=0']])),
}
export const setup = () => ({ tokens: openSessions(cards.slice(100, 100 + 400).map((card) => card.code)) })
export default function ({ tokens }) {
  // Une session par achat : deux achats sur la même session se videraient le panier l'un à l'autre.
  const token = tokens[exec.scenario.iterationInTest % tokens.length]
  const key = attemptKey()
  // L'app peut être morte à cet instant : sans panier enregistré, l'achat n'aurait rien à tester.
  const lines = [{ productId: 7, quantity: 5 + random(20) }]
  for (let attempt = 0; attempt < 8; attempt++) {
    if (call('PUT', '/cart', { token, body: { lines }, op: 'cart', expected: [200, 0] }).status === 200) break
    sleep(1)
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const response = call('POST', '/checkout', { token, body: { attemptKey: key, paymentToken: 'k6' }, op: 'checkout', expected: [200, 201, 202, 402, 409, 0], trend: checkoutMs, timeout: '30s' })
    const result = { 200: 'confirmed', 201: 'confirmed', 402: 'declined', 409: 'cart_lost' }[response.status]
    if (result) return finals.add(1, { result })
    sleep(4)
  }
  finals.add(1, { result: 'pending' })
}
export const handleSummary = summary('crash')
