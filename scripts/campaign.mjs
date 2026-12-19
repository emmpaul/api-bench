// Campagne de charge, en une commande :
//   node scripts/campaign.mjs                         version courte, toutes les apps présentes
//   node scripts/campaign.mjs --profile long          trois passages, durées longues
//   node scripts/campaign.mjs --apps aspnetcore,rails --tests catalog,journey --variants c
// Écrit results/runs.json (résumé versionné) ; le détail brut reste dans results/raw/.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { reset } from './fixtures.mjs'
import { query, runFile, runSql } from './lib/sql.mjs'
import { PORTS, ROOT, killApp, observeSql, reviveApp, sampleUsage, sleep, startApp, stopApp, verify, waitForApp } from './lib/stack.mjs'

const { values: args } = parseArgs({ options: {
  apps: { type: 'string' }, tests: { type: 'string' }, variants: { type: 'string' }, modes: { type: 'string' },
  profile: { type: 'string', default: 'short' }, passes: { type: 'string' }, build: { type: 'boolean', default: false },
  out: { type: 'string', default: 'results/runs.json' },
} })
const PROFILES = {
  short: { passes: 1, step: 6, seconds: 20, pingStep: 5 },
  long: { passes: 3, step: 20, seconds: 60, pingStep: 10 },
}
const profile = PROFILES[args.profile]
const apps = (args.apps?.split(',') ?? Object.keys(PORTS)).filter((app) => existsSync(`${ROOT}apps/${app}/compose.yaml`))
const passes = Number(args.passes ?? profile.passes)
const BASE = args.variants?.split(',')[0] ?? 'c'     // variante des tests qui ne comparent pas les variantes

// D = les vues de A, plus le cache du framework.
const VARIANTS = { a: { file: 'a', cache: 0 }, b: { file: 'b', cache: 0 }, c: { file: 'c', cache: 0 }, d: { file: 'a', cache: 60 } }
const PLAN = [
  { test: 'smoke', script: 'smoke', writes: true },
  { test: 'ping', script: 'ping', env: { SECONDS: profile.pingStep } },
  ...(args.variants?.split(',') ?? ['a', 'b', 'c', 'd']).map((variant) => ({ test: 'catalog', script: 'catalog', variant, env: { SECONDS: profile.step } })),
  // Sans le tri par prix : ce que A et B tiennent quand la fonction de prix ne s'exécute que sur la page affichée.
  ...['a', 'b'].filter((variant) => !args.variants || args.variants.split(',').includes(variant))
    .map((variant) => ({ test: 'catalog-noprice', script: 'catalog', variant, env: { SECONDS: profile.step, PRICE_SORT: 'off' } })),
  { test: 'journey', script: 'journey', writes: true, env: { SECONDS: profile.seconds } },
  { test: 'guessing', script: 'journey', writes: true, env: { SECONDS: profile.seconds, GUESS: '1' } },
  { test: 'same-voucher', script: 'same-voucher', writes: true },
  ...['hold', 'lock'].flatMap((mode) => [
    { test: 'same-card', script: 'same-card', mode, writes: true },
    { test: 'till', script: 'journey', mode, writes: true, till: true, env: { SECONDS: profile.seconds, RATE: '100', CARD_POOL: '20', BUY_SHARE: '0.18' } },
    { test: 'crash', script: 'crash', mode, writes: true, crash: true },
  ]),
].filter(({ test, mode = 'hold' }) => (!args.tests || args.tests.split(',').includes(test)) && (!args.modes || args.modes.split(',').includes(mode)))

mkdirSync(`${ROOT}results/raw`, { recursive: true })
mkdirSync(`${ROOT}k6/data`, { recursive: true })
if (!existsSync(`${ROOT}k6/data/pool.json`)) {
  const pool = {
    cards: (await query('SELECT card_code, balance FROM bench.card_pool WHERE n BETWEEN 1001 AND 21000 ORDER BY n')).map(([code, balance]) => ({ code, balance })),
    vouchers: (await query('SELECT sale_code FROM bench.voucher_pool WHERE n > 1000 ORDER BY n')).map(([code]) => code),
  }
  writeFileSync(`${ROOT}k6/data/pool.json`, JSON.stringify(pool))
}

const runsFile = ROOT + args.out
const runs = existsSync(runsFile) ? JSON.parse(readFileSync(runsFile, 'utf8')) : []
const campaign = new Date().toISOString().slice(0, 19)
const state = {}

function k6(script, env, out) {
  const child = spawn('k6', ['run', '--quiet', '--no-color', `k6/${script}.js`], { cwd: ROOT, env: { ...process.env, ...Object.fromEntries(Object.entries(env).map(([k, v]) => [k, String(v)])), OUT: out } })
  let log = ''
  child.stdout.on('data', (chunk) => (log += chunk)); child.stderr.on('data', (chunk) => (log += chunk))
  const done = new Promise((resolve, reject) => { child.on('error', reject); child.on('close', (code) => resolve({ code, log })) })
  return { child, done }
}

/** Amène l'app et la base dans la configuration du test, sans redémarrage inutile. */
async function prepare(app, { mode = 'hold', variant = BASE, writes }) {
  const { file, cache } = VARIANTS[variant]
  if (state.file !== file) { await runFile(`variants/${file}.sql`); state.file = file; state.warm = null }
  const wanted = `${app}/${mode}/${cache}`
  if (state.app !== wanted) {
    const startupMs = await startApp(app, { mode, cache, build: args.build && !state.built?.has(app) })
    ;(state.built ??= new Set()).add(app)
    state.app = wanted; state.warm = null; state.startupMs = startupMs
  }
  if (writes) await reset()
  // Préchauffage : JIT, pools de connexions, plans d'exécution, pages en mémoire.
  if (state.warm !== `${wanted}/${file}`) {
    await k6('catalog', { BASE_URL: base(app), RATES: '20', SECONDS: 4 }, 'results/raw/warmup.json').done
    if (writes) { await k6('smoke', { BASE_URL: base(app), ITERATIONS: 10 }, 'results/raw/warmup.json').done; await verify(); await reset() }
    state.warm = `${wanted}/${file}`
  }
}
const base = (app) => `http://localhost:${PORTS[app]}`

async function execute(app, entry, pass) {
  const { test, script, mode = 'hold', variant = BASE, env = {}, writes, till, crash } = entry
  const id = `${app}-${test}-${variant}-${mode}-${pass}`
  await prepare(app, { mode, variant, writes })
  const finishSql = await observeSql(id)
  const out = `results/raw/${id}.json`
  const startedAt = Date.now()
  const { child, done } = k6(script, { BASE_URL: base(app), ...env }, out)
  const stopUsage = sampleUsage(app, child.pid)
  const tills = till ? Array.from({ length: 8 }, () => runSql(`EXEC bench.RunTill '${id}', ${env.SECONDS}, ${env.CARD_POOL}`, { discard: true })) : []
  let crashInfo
  if (crash) {
    const orders = async () => +(await query('SELECT COUNT(*) FROM app.open_order WITH (NOLOCK)'))[0][0]
    while ((await orders()) < 60 && Date.now() - startedAt < 60_000) await sleep(200)
    await killApp(app)
    const killedAt = Date.now()
    await sleep(1500)
    const [[open]] = await query("SELECT COUNT(*) FROM app.open_order WITH (NOLOCK) WHERE status = 'pending'")
    await reviveApp(app); await waitForApp(app)
    crashInfo = { openAfterKill: +open, downMs: Date.now() - killedAt }
  }
  const { code, log } = await done
  const usage = stopUsage()
  const durationMs = Date.now() - startedAt
  await Promise.all(tills)
  const sql = await finishSql()
  const checks = writes ? await verify() : null
  if (crash) {
    const [[slowest]] = await query("SELECT ISNULL(MAX(DATEDIFF(millisecond, created_at, resolved_at)), 0) FROM app.open_order WHERE status <> 'pending'")
    crashInfo.slowestOrderMs = +slowest
  }
  const tillStats = till ? (await query(`SELECT DISTINCT COUNT(*) OVER (), PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY elapsed_ms) OVER (), PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY elapsed_ms) OVER (),
      MAX(elapsed_ms) OVER (), SUM(CASE error_number WHEN 1222 THEN 1 ELSE 0 END) OVER (), SUM(CASE error_number WHEN 1205 THEN 1 ELSE 0 END) OVER () FROM bench.till_sample WHERE run = '${id}'`))
    .map(([debits, p50, p95, max, timeouts, deadlocks]) => ({ debits: +debits, p50: +p50, p95: +p95, max: +max, timeouts: +timeouts, deadlocks: +deadlocks }))[0] : undefined
  if (!existsSync(ROOT + out)) throw new Error(`k6 n'a rien écrit pour ${id} (code ${code}) :\n${log.slice(-2000)}`)
  const summary = JSON.parse(readFileSync(ROOT + out, 'utf8'))
  const result = { campaign, profile: args.profile, app, test, variant, mode, pass, durationMs, startupMs: state.startupMs, k6Exit: code,
    metrics: compact(summary.metrics), usage, sql, checks, till: tillStats, crash: crashInfo }
  runs.push(result)
  writeFileSync(runsFile, JSON.stringify(runs, null, 1) + '\n')
  const violated = checks?.violations.length ? ` VIOLATIONS : ${checks.violations.map((v) => `${v.rule} (${v.count})`).join(', ')}` : ''
  console.log(`${new Date().toTimeString().slice(0, 8)} ${id} : ${Math.round(durationMs / 1000)} s, k6 ${code}${violated}`)
}

/** Garde les valeurs utiles du résumé de k6, arrondies. */
function compact(metrics) {
  const keep = /^(read_ms|enter_ms|checkout_ms|booking_ms|guess_ms|unexpected_errors|outcomes|final_outcomes|http_reqs|iterations|dropped_iterations|iteration_duration)/
  return Object.fromEntries(Object.entries(metrics).filter(([name]) => keep.test(name)).map(([name, metric]) =>
    [name, Object.fromEntries(Object.entries(metric.values ?? metric).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, +v.toFixed(4)]))]))
}

for (let pass = 1; pass <= passes; pass++) {
  // Ordre tourné d'un passage à l'autre : aucune app n'est toujours mesurée en premier.
  const order = apps.map((_, i) => apps[(i + pass - 1) % apps.length])
  if (pass % 2 === 0) order.reverse()
  for (const app of order) {
    for (const entry of PLAN) {
      try { await execute(app, entry, pass) } catch (error) {
        console.error(`ÉCHEC ${app} ${entry.test} : ${error.message}`)
        runs.push({ campaign, app, test: entry.test, variant: entry.variant ?? BASE, mode: entry.mode ?? 'hold', pass, failed: error.message.slice(0, 500) })
        writeFileSync(runsFile, JSON.stringify(runs, null, 1) + '\n')
        state.app = null
      }
    }
    await stopApp(app)
    state.app = null
  }
}
