// Joue la conformité d'une app dans chaque mode et vérifie ensuite les règles en SQL.
//   node scripts/conformance.mjs aspnetcore                 hold, lock, cache, puis source remplacée
//   node scripts/conformance.mjs aspnetcore --cases hold
// Écrit results/conformance.json (une rangée par app et par cas, la plus récente).
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { writeFixtures } from './fixtures.mjs'
import { runFile } from './lib/sql.mjs'
import { PORTS, ROOT, startApp, verify } from './lib/stack.mjs'

const { values: args, positionals: [app] } = parseArgs({ allowPositionals: true, options: { cases: { type: 'string' }, build: { type: 'boolean', default: false } } })
const CASES = {
  hold: { mode: 'hold', cache: 0, variant: 'b' },
  lock: { mode: 'lock', cache: 0, variant: 'b' },
  cache: { mode: 'hold', cache: 60, variant: 'b' },
  next: { mode: 'hold', cache: 0, variant: 'next' },     // question 3 : autre système derrière les vues
}
const file = `${ROOT}results/conformance.json`
mkdirSync(`${ROOT}results/raw`, { recursive: true })
let failed = false
for (const name of args.cases?.split(',') ?? Object.keys(CASES)) {
  const { mode, cache, variant } = CASES[name]
  await runFile(`variants/${variant}.sql`)
  await startApp(app, { mode, cache, build: args.build })
  await writeFixtures()
  const out = await new Promise((resolve) => execFile('node', ['--test', '--test-reporter=tap', 'contract/conformance/'],
    { cwd: ROOT, maxBuffer: 1e8, env: { ...process.env, BASE_URL: `http://localhost:${PORTS[app]}`, CHECKOUT_MODE: mode } }, (_, stdout) => resolve(stdout)))
  writeFileSync(`${ROOT}results/raw/conformance-${app}-${name}.tap`, out)
  const count = (key) => Number(new RegExp(`^# ${key} (\\d+)`, 'm').exec(out)?.[1] ?? NaN)
  const { violations } = await verify()
  const row = { app, case: name, tests: count('tests'), pass: count('pass'), fail: count('fail'), skipped: count('skipped'),
    failures: [...out.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map(([, title]) => title), violations, date: new Date().toISOString().slice(0, 10) }
  const rows = (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []).filter((r) => r.app !== app || r.case !== name)
  writeFileSync(file, JSON.stringify([...rows, row], null, 1) + '\n')
  failed ||= row.fail !== 0 || violations.length > 0
  console.log(`${app} ${name} : ${row.pass} réussis, ${row.fail} ratés, ${row.skipped} sautés ; règles SQL : ${violations.length ? JSON.stringify(violations) : 'respectées'}`)
}
await runFile('variants/b.sql')
process.exitCode = failed ? 1 : 0
