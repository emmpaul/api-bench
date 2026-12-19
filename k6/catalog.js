// Lectures du catalogue à taux d'arrivée fixe, par paliers, jusqu'à la rupture.
// Une lecture abandonne après 5 s et compte alors comme une erreur. L'écart entre deux paliers est plus long que ce délai :
// aucune requête lente n'est coupée par k6, donc aucune ne disparaît des résultats.
// PRICE_SORT=off retire le tri par prix, pour voir ce que les variantes tiennent sans lui.
import { browse, cards, openSessions, pick, summary, trendStats } from './lib/common.js'

const seconds = Number(__ENV.SECONDS || 10)
const steps = (__ENV.RATES || '20,100,200,400,800,1600').split(',').map(Number)
const gap = 6
export const options = {
  summaryTrendStats: trendStats,
  setupTimeout: '120s',
  scenarios: Object.fromEntries(steps.map((rate, i) => [`r${rate}`, {
    executor: 'constant-arrival-rate', rate, timeUnit: '1s', duration: `${seconds}s`, startTime: `${i * (seconds + gap)}s`, gracefulStop: `${gap}s`,
    preAllocatedVUs: Math.min(20 + rate, 400), maxVUs: 600, env: { STAGE: `r${rate}` }, tags: { stage: `r${rate}` },
  }])),
  thresholds: Object.fromEntries(steps.flatMap((rate) => [
    [`read_ms{stage:r${rate}}`, [{ threshold: 'p(95)<500', abortOnFail: true, delayAbortEval: `${Math.max(seconds - 2, 3)}s` }]],
    [`unexpected_errors{stage:r${rate}}`, [{ threshold: 'rate<0.01', abortOnFail: true, delayAbortEval: `${Math.max(seconds - 2, 3)}s` }]],
    [`dropped_iterations{scenario:r${rate}}`, ['count>=0']],
    ...['categories', 'list_name', 'list_category', 'list_price', 'search', 'detail'].map((op) => [`read_ms{stage:r${rate},op:${op}}`, ['max>=0']]),
  ])),
}
export const setup = () => ({ tokens: openSessions(cards.slice(0, 40).map((card) => card.code)) })
export default function ({ tokens }) { browse(pick(tokens), { stage: __ENV.STAGE }, '5s') }
export const handleSummary = summary('catalog')
