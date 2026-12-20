// Tableaux du rapport, tirés des fichiers de results/ : node scripts/tables.mjs [runs.json]
// Écrit results/TABLES.md. Chaque valeur est la médiane des passages ; rien n'est saisi à la main.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const ROOT = new URL('../results/', import.meta.url)
const read = (name) => (existsSync(new URL(name, ROOT)) ? JSON.parse(readFileSync(new URL(name, ROOT), 'utf8')) : [])
const runs = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : read('runs.json')
const ok = runs.filter((run) => !run.failed)

const median = (values) => {
  const list = values.filter((value) => typeof value === 'number' && !Number.isNaN(value)).sort((a, b) => a - b)
  if (list.length === 0) return null
  const middle = list.length >> 1
  return list.length % 2 ? list[middle] : (list[middle - 1] + list[middle]) / 2
}
const format = (value, digits = 0) => (value === null || value === undefined ? '·' : value.toFixed(digits).replace('.', ','))
const ms = (value) => format(value, value !== null && value < 10 ? 1 : 0)
const table = (title, head, rows, note) => rows.length === 0 ? '' :
  `## ${title}\n\n${note ? `${note}\n\n` : ''}| ${head.join(' | ')} |\n|${head.map((_, i) => (i === 0 ? ' --- ' : ' ---: ')).join('|')}|\n${rows.map((row) => `| ${row.join(' | ')} |`).join('\n')}\n\n`

/** Regroupe les passages d'une même configuration. */
function groups(test) {
  const map = new Map()
  for (const run of ok.filter((r) => r.test === test)) {
    const key = [run.app, run.variant, run.mode].join('|')
    map.set(key, [...(map.get(key) ?? []), run])
  }
  return [...map.values()].map((list) => ({
    ...list[0], passes: list.length, runs: list,
    metric: (name, stat) => median(list.map((run) => run.metrics[name]?.[stat])),
    use: (name, stat) => median(list.map((run) => run.usage[name]?.[stat])),
    of: (pick) => median(list.map(pick)),
    violations: list.flatMap((run) => run.checks?.violations ?? []),
  }))
}
const stagesOf = (group) => Object.keys(group.metrics).map((name) => /^read_ms\{stage:r(\d+)\}$/.exec(name)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b)
const holdsStage = (run, rate) => {
  const reads = run.metrics[`read_ms{stage:r${rate}}`]
  if (!reads?.count) return false
  const dropped = run.metrics[`dropped_iterations{scenario:r${rate}}`]?.count ?? 0
  const errors = run.metrics[`unexpected_errors{stage:r${rate}}`]?.rate ?? 0
  return reads['p(95)'] < 500 && errors < 0.01 && dropped / (reads.count + dropped) < 0.05
}
const verdict = (group) => group.violations.length === 0 ? 'respectées' : group.violations.map(({ rule, count }) => `**${rule} (${count})**`).join(', ')

let out = '# Tableaux de mesure\n\nGénérés par `scripts/tables.mjs`. Médiane des passages, temps en millisecondes. Même machine pour k6, l\'app et SQL Server, image SQL Server émulée : comparer les colonnes entre elles, pas à une production.\n\n'

out += table('Conformité', ['App', 'Cas', 'Réussis', 'Ratés', 'Sautés', 'Règles SQL'],
  read('conformance.json').map((row) => [row.app, row.case, row.pass, row.fail, row.skipped, row.violations.length ? row.violations.map((v) => v.rule).join(', ') : 'respectées']))

const sql = ['a', 'b', 'c'].flatMap((variant) => read(`sql-${variant}.json`))
const cell = (variant, workload, clients) => sql.find((row) => row.variant === variant && row.workload === workload && row.clients === clients)
out += table('Variantes A, B, C sans API', ['Charge', 'Clients', 'A p50', 'A appels/s', 'B p50', 'B appels/s', 'C p50', 'C appels/s'],
  [...new Set(sql.map((row) => row.workload))].flatMap((workload) => [1, 16].map((clients) =>
    [workload, clients, ...['a', 'b', 'c'].flatMap((variant) => { const c = cell(variant, workload, clients); return c ? [c.p50Ms === 0 ? '< 4' : ms(c.p50Ms), format(c.callsPerSecond, 1)] : ['·', '·'] })])),
  'L\'horloge du serveur émulé avance par pas d\'environ 4 ms : sous ce seuil, lire plutôt les appels par seconde.')

// Un palier n'est retenu que si k6 l'a vraiment joué, sans itération abandonnée en nombre.
const stageRows = (test) => groups(test).flatMap((group) => stagesOf(group).map((rate) => {
  const tag = `{stage:r${rate}}`
  const count = group.metric(`read_ms${tag}`, 'count')
  if (!count) return null
  const dropped = group.metric(`dropped_iterations{scenario:r${rate}}`, 'count') ?? 0
  const p95 = group.metric(`read_ms${tag}`, 'p(95)')
  const errors = (group.metric(`unexpected_errors${tag}`, 'rate') ?? 0) * 100
  const holding = group.runs.filter((run) => holdsStage(run, rate)).length
  return [group.app, ...(test.startsWith('catalog') ? [group.variant.toUpperCase()] : []), rate, count, dropped, ms(group.metric(`read_ms${tag}`, 'med')), ms(p95), ms(group.metric(`read_ms${tag}`, 'p(99)')),
    format(errors, 1), `${holding === group.passes ? 'tient' : holding === 0 ? '**rupture**' : '**instable**'} (${holding}/${group.passes})`]
}).filter(Boolean))
out += table('Catalogue par paliers', ['App', 'Variante', 'req/s visées', 'Reçues', 'Abandonnées', 'p50', 'p95', 'p99', 'Erreurs %', 'Palier'], stageRows('catalog'),
  'Variante D : les vues de A, plus le cache du framework. Une lecture abandonne après 5 s et compte comme une erreur. La montée s\'arrête au premier palier hors seuil (p95 de 500 ms ou 1 % d\'erreurs). La dernière colonne compte les passages qui tiennent le palier ; un passage arrêté avant compte comme une rupture.')
out += table('Catalogue par paliers, sans tri par prix', ['App', 'Variante', 'req/s visées', 'Reçues', 'Abandonnées', 'p50', 'p95', 'p99', 'Erreurs %', 'Palier'], stageRows('catalog-noprice'))
const READS = { categories: 'catégories', list_name: 'liste par nom', list_category: 'liste d\'une catégorie', list_price: 'liste par prix', search: 'recherche', detail: 'détail' }
const readStat = (variant, op, stat) => median(ok.filter((run) => run.test === 'catalog' && run.variant === variant)
  .map((run) => run.metrics[`read_ms{stage:r20,op:${op}}`]).filter((reads) => reads?.count).map((reads) => reads[stat]))
out += table('Lectures à 20 req/s, par variante', ['Lecture', ...['A', 'B', 'C', 'D'].flatMap((variant) => [`${variant} p50`, `${variant} p95`])],
  Object.entries(READS).map(([op, label]) => [label, ...['a', 'b', 'c', 'd'].flatMap((variant) => [ms(readStat(variant, op, 'med')), ms(readStat(variant, op, 'p(95)'))])]),
  'Médiane de toutes les apps et de tous les passages. 5000 = abandon par k6.')
out += table('Framework seul (`/ping`)', ['App', 'req/s visées', 'Reçues', 'Abandonnées', 'p50', 'p95', 'p99', 'Erreurs %', 'Palier'], stageRows('ping'))

const usageHead = ['CPU app %', 'CPU app max %', 'Mo app', 'CPU SQL %', 'CPU SQL max %', 'CPU k6 %', 'CPU k6 max %']
const usage = (group) => [format(group.use(group.app, 'cpuAvg')), format(group.use(group.app, 'cpuMax')), format(group.use(group.app, 'mbMax')),
  format(group.use('mssql', 'cpuAvg')), format(group.use('mssql', 'cpuMax')), format(group.use('k6', 'cpuAvg')), format(group.use('k6', 'cpuMax'))]
out += table('Ressources', ['App', 'Test', 'Variante', 'Mode', ...usageHead, 'Démarrage ms'],
  ['ping', 'catalog', 'journey', 'guessing', 'till', 'same-card'].flatMap((test) => groups(test).map((g) => [g.app, test, g.variant.toUpperCase(), g.mode, ...usage(g), format(g.of((run) => run.startupMs))])),
  '100 % = un processeur. L\'app en a deux, SQL Server six. `docker stats` compte le cache disque dans la mémoire de SQL Server.')

const journeyRow = (g) => [g.app, g.variant.toUpperCase(), g.mode, ms(g.metric('read_ms', 'med')), ms(g.metric('read_ms', 'p(95)')), ms(g.metric('enter_ms', 'p(95)')), ms(g.metric('checkout_ms', 'med')), ms(g.metric('checkout_ms', 'p(95)')), ms(g.metric('checkout_ms', 'p(99)')),
  format((g.metric('unexpected_errors', 'rate') ?? 0) * 100, 2), verdict(g)]
const journeyHead = ['App', 'Variante', 'Mode', 'Lecture p50', 'Lecture p95', 'Entrée p95', 'Achat p50', 'Achat p95', 'Achat p99', 'Erreurs %', 'Règles SQL']
out += table('Parcours', journeyHead, groups('journey').map(journeyRow))
out += table('Parcours avec un robot', [...journeyHead, 'Essais du robot refusés', 'Essais bloqués (429)'], groups('guessing').map((g) =>
  [...journeyRow(g), format(g.metric('outcomes{op:guess,status:403}', 'count')), format(g.metric('outcomes{op:guess,status:429}', 'count'))]))

out += table('Parcours avec la caisse externe', [...journeyHead, 'Caisse p50', 'Caisse p95', 'Caisse max', 'Caisse abandons (total)', 'Interblocages (total)', 'Attente de verrou ms'], groups('till').map((g) =>
  [...journeyRow(g), format(g.of((r) => r.till.p50)), format(g.of((r) => r.till.p95)), format(g.of((r) => r.till.max)), g.runs.reduce((sum, run) => sum + run.till.timeouts, 0), g.runs.reduce((sum, run) => sum + run.sql.deadlocks, 0),
    format(g.of((r) => r.sql.waits.filter(({ type }) => type.startsWith('LCK_')).reduce((sum, { ms: wait }) => sum + wait, 0)))]))
out += table('Cinquante achats sur la même carte', ['App', 'Mode', 'Achat p50', 'Achat p95', 'Achat max', 'Confirmés', 'Refusés', 'En attente', 'Erreurs %', 'Règles SQL'], groups('same-card').map((g) =>
  [g.app, g.mode, ms(g.metric('checkout_ms', 'med')), ms(g.metric('checkout_ms', 'p(95)')), ms(g.metric('checkout_ms', 'max')), ...[201, 402, 202].map((status) => format(g.metric(`outcomes{op:checkout,status:${status}}`, 'count'))),
    format((g.metric('unexpected_errors', 'rate') ?? 0) * 100, 1), verdict(g)]))
out += table('Cinquante réservations du même bon', ['App', 'Réussies', 'Refusées', 'p95', 'Règles SQL'], groups('same-voucher').map((g) =>
  [g.app, format(g.metric('outcomes{op:booking,status:201}', 'count')), format(g.metric('outcomes{op:booking,status:409}', 'count')), ms(g.metric('booking_ms', 'p(95)')), verdict(g)]))
out += table('API tuée pendant des paiements', ['App', 'Mode', 'Ouvertes à l\'arrêt', 'Indisponible ms', 'Confirmés', 'Refusés', 'Sans réponse finale', 'Plus longue commande ms', 'Règles SQL'], groups('crash').map((g) =>
  [g.app, g.mode, format(g.of((r) => r.crash.openAfterKill)), format(g.of((r) => r.crash.downMs)), ...['confirmed', 'declined', 'pending'].map((result) => format(g.metric(`final_outcomes{result:${result}}`, 'count'))),
    format(g.of((r) => r.crash.slowestOrderMs)), verdict(g)]))

// Question 5 : temps HTTP total contre temps passé dans SQL Server, mesuré par Query Store.
out += table('Part de SQL Server dans le temps de réponse', ['App', 'Test', 'Variante', 'Requêtes HTTP', 'HTTP moyen', 'SQL moyen par requête', 'Part SQL %'],
  ['catalog', 'journey'].flatMap((test) => groups(test).filter(({ variant }) => variant === 'c').map((g) => {
    const refresh = (run) => run.sql.queries.filter(({ source }) => source.startsWith('app.Refresh')).reduce((sum, { totalMs }) => sum + totalMs, 0)
    const total = (run) => ['read_ms', 'enter_ms', 'checkout_ms', 'booking_ms'].reduce((sum, name) => sum + (run.metrics[name] ? run.metrics[name].avg * run.metrics[name].count : 0), 0)
    const requests = (run) => run.metrics.http_reqs.count
    const http = g.of((run) => total(run) / requests(run)), inSql = g.of((run) => (run.sql.sqlTotalMs - refresh(run)) / requests(run))
    return [g.app, test, g.variant.toUpperCase(), format(g.of(requests)), ms(http), format(inSql, 1), format((inSql / http) * 100)]
  })), 'Variante C seulement, sans sa tâche de rafraîchissement. Sur A, B et D, des requêtes continuent dans SQL Server après l\'abandon du client : le rapport n\'y a pas de sens. Le reste contient le framework, le pilote, le réseau et l\'attente d\'une connexion ; dans « parcours », aussi les 300 ms du paiement.')

const failed = runs.filter((run) => run.failed)
out += table('Tests qui n\'ont pas abouti', ['App', 'Test', 'Mode', 'Passage', 'Raison'], failed.map((run) => [run.app, run.test, run.mode, run.pass, run.failed.replace(/\s+/g, ' ').slice(0, 160)]))
writeFileSync(new URL('TABLES.md', ROOT), out)
console.log(`results/TABLES.md : ${ok.length} mesures, ${failed.length} tests non aboutis`)
