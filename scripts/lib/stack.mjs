// Conteneurs, mesures système et état de SQL Server autour d'un test.
import { spawn, execFile } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { query, runSql } from './sql.mjs'

const run = promisify(execFile)
export const ROOT = new URL('../../', import.meta.url).pathname
// Ports des conteneurs sur l'hôte. 5001 à 5007 restent aux serveurs de développement : on ne mesure jamais l'un pour l'autre.
export const PORTS = { aspnetcore: 5011, abp: 5012, nestjs: 5013, adonisjs: 5014, django: 5015, rails: 5016, laravel: 5017 }
export const PAYMENT_URL = 'http://localhost:5100'
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const compose = (app, args, env = {}) =>
  run('docker', ['compose', '-f', 'compose.yaml', '-f', `apps/${app}/compose.yaml`, ...args], { cwd: ROOT, env: { ...process.env, ...env }, maxBuffer: 1e8 })

export async function freeGigabytes() {
  const { stdout } = await run('df', ['-g', ROOT])
  return Number(stdout.trim().split('\n').at(-1).split(/\s+/)[3])
}

/** Lance une app seule dans la configuration voulue et attend qu'elle réponde. Retourne son temps de démarrage. */
export async function startApp(app, { mode = 'hold', cache = 0, build = false } = {}) {
  if ((await freeGigabytes()) < 8) throw new Error('Moins de 8 Go libres : arrêt.')
  for (const other of Object.keys(PORTS)) {
    if (other !== app && existsSync(`${ROOT}apps/${other}/compose.yaml`)) await compose(other, ['stop', '-t', '5', other])
  }
  if (build) await compose(app, ['build', app])
  const started = Date.now()
  await compose(app, ['up', '-d', '--force-recreate', '--no-deps', app], { CHECKOUT_MODE: mode, CATALOG_CACHE_SECONDS: String(cache) })
  await waitForApp(app)
  return Date.now() - started
}
export async function waitForApp(app, limitMs = 90_000) {
  const limit = Date.now() + limitMs
  while (Date.now() < limit) {
    try { if ((await fetch(`http://localhost:${PORTS[app]}/ping`, { signal: AbortSignal.timeout(1000) })).ok) return } catch { /* pas encore prête */ }
    await sleep(100)
  }
  throw new Error(`${app} ne répond pas après ${limitMs / 1000} s`)
}
export const stopApp = (app) => compose(app, ['stop', '-t', '5', app])
export const killApp = (app) => compose(app, ['kill', app])
export const reviveApp = (app) => compose(app, ['start', app])

/** Échantillonne processeur et mémoire des conteneurs et d'un processus de l'hôte (k6). */
export function sampleUsage(app, pid) {
  const usage = {}
  const add = (name, cpu, mb) => { const u = (usage[name] ??= { cpu: [], mb: [] }); u.cpu.push(cpu); if (mb) u.mb.push(mb) }
  const toMb = (text) => { const [, n, unit] = /([\d.]+)([KMG]i?B)/.exec(text) ?? [, 0, 'MiB']; return unit.startsWith('G') ? n * 1024 : unit.startsWith('K') ? n / 1024 : +n }
  const child = spawn('docker', ['stats', '--format', '{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}', `api-bench-${app}-1`, 'api-bench-mssql-1', 'api-bench-payment-1'])
  child.stdout.setEncoding('utf8').on('data', (text) => {
    for (const line of text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').split('\n')) {
      const [name, cpu, memory] = line.split('\t')
      if (memory) add(name.replace(/^api-bench-|-1$/g, ''), parseFloat(cpu), toMb(memory))
    }
  })
  const timer = setInterval(() => execFile('ps', ['-o', '%cpu=', '-p', String(pid)], (error, out) => { if (!error && out.trim()) add('k6', parseFloat(out)) }), 1000)
  const mean = (list) => list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null
  return () => {
    child.kill(); clearInterval(timer)
    return Object.fromEntries(Object.entries(usage).map(([name, { cpu, mb }]) =>
      [name, { cpuAvg: mean(cpu), cpuMax: Math.round(Math.max(...cpu)), ...(mb.length ? { mbAvg: mean(mb), mbMax: Math.round(Math.max(...mb)) } : {}) }]))
  }
}

const IDLE_WAITS = `'SLEEP_TASK','LAZYWRITER_SLEEP','XE_TIMER_EVENT','XE_DISPATCHER_WAIT','REQUEST_FOR_DEADLOCK_SEARCH','LOGMGR_QUEUE','CHECKPOINT_QUEUE','BROKER_TO_FLUSH','BROKER_TASK_STOP','BROKER_EVENTHANDLER','SQLTRACE_BUFFER_FLUSH','SQLTRACE_INCREMENTAL_FLUSH_SLEEP','DIRTY_PAGE_POLL','HADR_FILESTREAM_IOMGR_IOCOMPLETION','SP_SERVER_DIAGNOSTICS_SLEEP','QDS_PERSIST_TASK_MAIN_LOOP_SLEEP','QDS_ASYNC_QUEUE','QDS_CLEANUP_STALE_QUERIES_TASK_MAIN_LOOP_SLEEP','WAITFOR','CLR_AUTO_EVENT','CLR_MANUAL_EVENT','FT_IFTS_SCHEDULER_IDLE_WAIT','DISPATCHER_QUEUE_SEMAPHORE','PVS_PREALLOCATE','PWAIT_EXTENSIBILITY_CLEANUP_TASK','PWAIT_DIRECTLOGCONSUMER_GETNEXT','SOS_WORK_DISPATCHER','VDI_CLIENT_OTHER','STARTUP_DEPENDENCY_MANAGER','RESOURCE_GOVERNOR_IDLE','XE_LIVE_TARGET_TVF','STRUCTURED_LOG_FLUSH','MEMORY_ALLOCATION_EXT','PREEMPTIVE_XE_GETTARGETSTATE','PREEMPTIVE_OS_FLUSHFILEBUFFERS','PWAIT_ALL_COMPONENTS_INITIALIZED','ONDEMAND_TASK_QUEUE','BROKER_RECEIVE_WAITFOR'`
const waits = async () => new Map((await query(`SELECT wait_type, wait_time_ms, waiting_tasks_count FROM sys.dm_os_wait_stats WHERE wait_type NOT IN (${IDLE_WAITS}) AND wait_time_ms > 0
  UNION ALL SELECT 'DEADLOCKS', cntr_value, 0 FROM sys.dm_os_performance_counters WHERE counter_name LIKE 'Number of Deadlocks%' AND instance_name LIKE '[_]Total%'`))
  .map(([type, ms, count]) => [type, { ms: +ms, count: +count }]))

/** Vide le Query Store et note les attentes ; la fonction retournée donne ce qui a changé. */
export async function observeSql(planPrefix) {
  await runSql('ALTER DATABASE bench_core SET QUERY_STORE CLEAR')
  const before = await waits()
  return async () => {
    const after = await waits()
    const delta = [...after].map(([type, value]) => ({ type, ms: value.ms - (before.get(type)?.ms ?? 0), count: value.count - (before.get(type)?.count ?? 0) }))
    await runSql('EXEC sys.sp_query_store_flush_db')
    // Les outils du banc (schéma bench, requêtes sys) ne comptent pas dans le temps des API.
    const rows = await query(`SELECT TOP 12 q.query_id, MIN(p.plan_id), SUM(s.count_executions), CAST(SUM(s.avg_duration * s.count_executions) / 1000 AS bigint),
        CAST(SUM(s.avg_cpu_time * s.count_executions) / 1000 AS bigint), CAST(MAX(s.max_duration) / 1000 AS bigint),
        CAST(SUM(SUM(s.avg_duration * s.count_executions)) OVER () / 1000 AS bigint), CAST(SUM(SUM(s.avg_cpu_time * s.count_executions)) OVER () / 1000 AS bigint),
        ISNULL(OBJECT_SCHEMA_NAME(q.object_id) + '.' + OBJECT_NAME(q.object_id), 'ad hoc'),
        REPLACE(REPLACE(REPLACE(LEFT(t.query_sql_text, 220), CHAR(10), ' '), CHAR(13), ' '), CHAR(9), ' ')
      FROM sys.query_store_query q JOIN sys.query_store_query_text t ON t.query_text_id = q.query_text_id
      JOIN sys.query_store_plan p ON p.query_id = q.query_id JOIN sys.query_store_runtime_stats s ON s.plan_id = p.plan_id
      WHERE ISNULL(OBJECT_SCHEMA_NAME(q.object_id), '') NOT IN ('bench', 'legacy') AND t.query_sql_text NOT LIKE '%sys.%' AND t.query_sql_text NOT LIKE '%bench.%'
      GROUP BY q.query_id, q.object_id, t.query_sql_text ORDER BY 4 DESC`)
    const queries = rows.map(([id, plan, executions, totalMs, cpuMs, maxMs, , , source, text]) =>
      ({ id: +id, plan: +plan, source, executions: +executions, totalMs: +totalMs, cpuMs: +cpuMs, avgMs: +(totalMs / executions).toFixed(2), maxMs: +maxMs, text: text?.replace(/\s+/g, ' ') }))
    mkdirSync(`${ROOT}results/raw/plans`, { recursive: true })
    for (const { id, plan, avgMs } of queries.slice(0, 3)) {
      if (avgMs < 20) continue
      const xml = await runSql(`SELECT query_plan FROM sys.query_store_plan WHERE plan_id = ${plan}`)
      writeFileSync(`${ROOT}results/raw/plans/${planPrefix}-q${id}.sqlplan`, xml)
    }
    return {
      sqlTotalMs: +(rows[0]?.[6] ?? 0), sqlCpuMs: +(rows[0]?.[7] ?? 0), queries,
      deadlocks: delta.find(({ type }) => type === 'DEADLOCKS')?.ms ?? 0,
      waits: delta.filter(({ type, ms }) => type !== 'DEADLOCKS' && ms > 0).sort((a, b) => b.ms - a.ms).slice(0, 8),
    }
  }
}

/** Attend la fin de la reprise, importe les encaissements et vérifie les règles. */
export async function verify({ limitMs = 60_000 } = {}) {
  const started = Date.now()
  let pending
  do {
    pending = +(await query("SELECT COUNT(*) FROM app.open_order WHERE status = 'pending'"))[0][0]
    if (pending > 0) await sleep(1000)
  } while (pending > 0 && Date.now() - started < limitMs)
  const charges = await (await fetch(`${PAYMENT_URL}/charges`)).json()
  await runSql('TRUNCATE TABLE bench.charge')
  for (let i = 0; i < charges.length; i += 500) {
    // Une charge par ligne : sqlcmd coupe les lignes trop longues, au milieu du JSON.
    const json = `[${charges.slice(i, i + 500).map((charge) => JSON.stringify(charge)).join(',\n')}]`.replaceAll("'", "''")
    await runSql(`INSERT bench.charge SELECT orderNumber, amount, status, chargeId FROM OPENJSON(N'${json}') WITH (orderNumber varchar(20), amount decimal(12,2), status varchar(10), chargeId varchar(64))`)
  }
  const violations = (await query('EXEC bench.CheckInvariants 1')).map(([rule, count, sample]) => ({ rule, count: +count, sample }))
  const [[orders, confirmed, declined, bookings]] = await query(`SELECT COUNT(*), ISNULL(SUM(CASE status WHEN 'confirmed' THEN 1 ELSE 0 END), 0),
    ISNULL(SUM(CASE status WHEN 'declined' THEN 1 ELSE 0 END), 0), (SELECT COUNT(*) FROM app.booking) FROM app.open_order`)
  return { violations, recoveryMs: Date.now() - started, orders: +orders, confirmed: +confirmed, declined: +declined, bookings: +bookings, charges: charges.length }
}
