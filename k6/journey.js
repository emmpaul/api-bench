// Trafic normal : 80 % navigation, 15 % entrée de code, 5 % achat ou réservation.
// GUESS=1 ajoute un robot qui essaie des codes au hasard. BUY_SHARE change la part d'achats : le test de la caisse
// la monte à 20 % sur vingt cartes, sinon les achats ne se croisent presque jamais.
import { book, browse, call, cards, enterCode, enterMs, openSessions, pick, pickCard, purchase, random, summary, trendStats, vouchers } from './lib/common.js'
import { Trend } from 'k6/metrics'

const seconds = Number(__ENV.SECONDS || 20)
const rate = Number(__ENV.RATE || 50)
const guessRate = Number(__ENV.GUESS_RATE || 50)
const buyShare = Number(__ENV.BUY_SHARE || 0.035)
const guessMs = new Trend('guess_ms', true)
const scenario = (exec, perSecond) => ({ executor: 'constant-arrival-rate', exec, rate: perSecond, timeUnit: '1s', duration: `${seconds}s`, preAllocatedVUs: Math.min(50 + perSecond, 400), maxVUs: 600, gracefulStop: '30s' })
export const options = {
  summaryTrendStats: trendStats,
  setupTimeout: '120s',
  scenarios: { journey: scenario('journey', rate), ...(__ENV.GUESS ? { robot: scenario('robot', guessRate) } : {}) },
  thresholds: {
    read_ms: ['p(95)<500'], checkout_ms: ['p(95)<1500'], unexpected_errors: ['rate<0.01'], enter_ms: ['max>=0'], booking_ms: ['max>=0'],
    'outcomes{op:checkout,status:201}': ['count>=0'], 'outcomes{op:checkout,status:202}': ['count>=0'], 'outcomes{op:checkout,status:402}': ['count>=0'],
    'outcomes{op:booking,status:201}': ['count>=0'],
    ...(__ENV.GUESS ? { 'outcomes{op:guess,status:429}': ['count>=0'], 'outcomes{op:guess,status:403}': ['count>=0'], 'outcomes{op:guess,status:201}': ['count==0'] } : {}),
  },
}
export const setup = () => ({ tokens: openSessions(cards.slice(0, 40).map((card) => card.code)) })
export function journey({ tokens }) {
  const r = Math.random()
  if (r < 0.80) browse(pick(tokens))
  else if (r < 0.80 + buyShare) purchase(pickCard().code)
  else if (r < 0.815 + buyShare) book(vouchers[random(vouchers.length)])
  else enterCode(pickCard().code)
}
// Le robot a cinq clés : la limite par client doit l'arrêter presque tout de suite.
export function robot() {
  call('POST', '/sessions', { body: { code: `V${random(1e9)}` }, headers: { 'X-Client-Key': `robot-${random(5)}` }, op: 'guess', expected: [403, 429], trend: guessMs })
}
export const handleSummary = summary('journey')
