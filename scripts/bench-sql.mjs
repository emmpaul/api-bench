// Mesure une variante sans API : node scripts/bench-sql.mjs a|b|c [secondes par palier]
import { writeFileSync } from 'node:fs'
import { runFile, runSql, query } from './lib/sql.mjs'

const variant = process.argv[2]
const seconds = Number(process.argv[3] ?? 3)
if (!['a', 'b', 'c'].includes(variant)) throw new Error('Variante attendue : a, b ou c')
const WORKLOADS = ['list_name', 'list_category', 'list_price', 'search', 'count', 'detail', 'enter_card', 'enter_unknown', 'book_voucher']
const CLIENTS = [1, 16]

await runFile(`variants/${variant}.sql`)
await runSql(`EXEC bench.Reset; DELETE bench.sql_sample WHERE variant = '${variant}';`)
const run = (name, workload, clients, duration, max) =>
  Promise.all(Array.from({ length: clients }, () =>
    runSql(`EXEC bench.RunWorkload '${name}', '${workload}', ${clients}, ${duration}, ${max}`, { discard: true })))
for (const workload of WORKLOADS) {
  await run('warmup', workload, 1, 1, 3)
  for (const clients of CLIENTS) await run(variant, workload, clients, seconds, 1000000)
}
const rows = await query(`
  SELECT DISTINCT workload, clients, COUNT(*) OVER w,
    CAST(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY elapsed_us) OVER w / 1000 AS decimal(12,1)),
    CAST(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY elapsed_us) OVER w / 1000 AS decimal(12,1)),
    CAST(AVG(cpu_ms * 1.0) OVER w AS decimal(12,1)),
    CAST(COUNT(*) OVER w * 1000.0 / NULLIF(DATEDIFF(millisecond, MIN(DATEADD(microsecond, -elapsed_us, finished_at)) OVER w, MAX(finished_at) OVER w), 0) AS decimal(12,1)),
    SUM(CASE WHEN error_number IS NULL THEN 0 ELSE 1 END) OVER w
  FROM bench.sql_sample WHERE variant = '${variant}' WINDOW w AS (PARTITION BY workload, clients)`.replace(/OVER w/g, 'OVER (PARTITION BY workload, clients)').replace(/ WINDOW w AS .*$/, ''))
const result = rows.map(([workload, clients, calls, p50, p95, cpu, rate, errors]) =>
  ({ variant, workload, clients: +clients, calls: +calls, p50Ms: +p50, p95Ms: +p95, cpuMs: +cpu, callsPerSecond: +rate, errors: +errors }))
  .sort((x, y) => WORKLOADS.indexOf(x.workload) - WORKLOADS.indexOf(y.workload) || x.clients - y.clients)
writeFileSync(new URL(`../results/sql-${variant}.json`, import.meta.url), JSON.stringify(result, null, 2) + '\n')
console.table(result)
