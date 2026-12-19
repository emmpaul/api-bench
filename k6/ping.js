// Coût du framework seul : aucune base, aucun paiement.
import { BASE_URL, call, summary, trendStats } from './lib/common.js'

const seconds = Number(__ENV.SECONDS || 10)
const steps = (__ENV.RATES || '1000,4000,8000,16000,24000').split(',').map(Number)
export const options = {
  summaryTrendStats: trendStats,
  discardResponseBodies: true,
  scenarios: Object.fromEntries(steps.map((rate, i) => [`r${rate}`, {
    executor: 'constant-arrival-rate', rate, timeUnit: '1s', duration: `${seconds}s`, startTime: `${i * (seconds + 1)}s`, gracefulStop: '1s',
    preAllocatedVUs: Math.min(50 + rate / 10, 500), maxVUs: 600, tags: { stage: `r${rate}` }, env: { STAGE: `r${rate}` },
  }])),
  // Une étape hors seuil arrête la montée : c'est la rupture.
  thresholds: Object.fromEntries(steps.flatMap((rate) => [
    [`read_ms{stage:r${rate}}`, [{ threshold: 'p(95)<500', abortOnFail: true, delayAbortEval: '4s' }]],
    [`unexpected_errors{stage:r${rate}}`, [{ threshold: 'rate<0.01', abortOnFail: true, delayAbortEval: '4s' }]],
    [`dropped_iterations{scenario:r${rate}}`, ['count>=0']],
  ])),
}
export default function () { call('GET', '/ping', { op: 'ping', timeout: '5s', tags: { stage: __ENV.STAGE } }) }
export const handleSummary = summary('ping')
