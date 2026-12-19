// Variante C : délai réel entre une écriture de l'ancien système et sa visibilité par les vues.
// node scripts/freshness.mjs   (environ une minute par relevé, le temps d'un passage de la tâche)
import { writeFileSync } from 'node:fs'
import { query, runSql } from './lib/sql.mjs'

const [[kind]] = await query("SELECT COUNT(*) FROM sys.sql_expression_dependencies WHERE referencing_id = OBJECT_ID('app.product') AND referenced_entity_name = 'product_read'")
if (kind !== '1') throw new Error('La variante C doit être active.')
const code = `FRESH${Date.now()}`
const since = Date.now()
await runSql(`EXEC legacy.UpdateProductPrice 7, 21.50;
  INSERT legacy.sale_registry (sale_code, kind, batch_code, status, valid_until) VALUES ('${code}', 'V', 'B001', 'A', '2031-12-31')`)
const seen = {}
try {
  while ((!seen.priceMs || !seen.codeMs) && Date.now() - since < 180_000) {
    const [[price, codes]] = await query(`SELECT (SELECT price FROM app.product WHERE catalog_id = 1 AND lang = N'fr' AND product_id = 7),
      (SELECT COUNT(*) FROM app.sale_code WHERE sale_code = '${code}')`)
    if (price === '21.50') seen.priceMs ??= Date.now() - since
    if (codes === '1') seen.codeMs ??= Date.now() - since
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
} finally {
  await runSql(`EXEC legacy.UpdateProductPrice 7, 20.00; DELETE legacy.sale_registry WHERE sale_code = '${code}'; DELETE app.sale_code_read WHERE sale_code = '${code}'`)
}
const refresh = (await query(`SELECT source, COUNT(*), AVG(DATEDIFF(millisecond, started_at, finished_at)), MAX(DATEDIFF(millisecond, started_at, finished_at)), AVG(cpu_ms), MAX(changed)
  FROM app.refresh_log GROUP BY source`)).map(([source, runs, avgMs, maxMs, cpuMs, changed]) => ({ source, runs: +runs, avgMs: +avgMs, maxMs: +maxMs, avgCpuMs: +cpuMs, maxChanged: +changed }))
writeFileSync(new URL('../results/sql-c-freshness.json', import.meta.url), JSON.stringify({ seen, refresh }, null, 2) + '\n')
console.log(seen); console.table(refresh)
