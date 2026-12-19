// Hook PostToolUse : cherche du copier-coller entre le fichier modifié et le reste de son projet.
// La portée est l'app du fichier, ou le code commun : deux apps qui se ressemblent sont voulues, elles suivent le même contrat.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const SHARED = ['contract', 'database', 'k6', 'payment', 'scripts']
const payload = JSON.parse(readFileSync(0, 'utf8'))
const file = relative(ROOT, resolve(payload.tool_response?.filePath ?? payload.tool_input?.file_path ?? ROOT))
if (file.startsWith('..') || !/\.(cs|ts|js|mjs|py|rb|php|sql)$/.test(file) || !existsSync(join(ROOT, file))) process.exit(0)

const [top, app] = file.split('/')
const scope = top === 'apps' ? [`apps/${app}`] : SHARED.includes(top) ? SHARED.filter((dir) => existsSync(join(ROOT, dir))) : []
if (scope.length === 0) process.exit(0)

const output = mkdtempSync(join(tmpdir(), 'jscpd-'))
try {
  const run = spawnSync(join(ROOT, 'node_modules/.bin/jscpd'), ['--config', '.jscpd.json', '--reporters', 'json', '--output', output, '--silent', '--absolute', ...scope], { cwd: ROOT, encoding: 'utf8' })
  const report = join(output, 'jscpd-report.json')
  if (!existsSync(report)) throw new Error((run.error?.message ?? run.stderr) || 'aucun rapport')
  const at = ({ name, start, end }) => `${relative(ROOT, resolve(ROOT, name))}:${start}-${end}`
  const clones = JSON.parse(readFileSync(report, 'utf8')).duplicates
    .filter(({ firstFile, secondFile }) => [firstFile, secondFile].some(({ name }) => relative(ROOT, resolve(ROOT, name)) === file))
  if (clones.length > 0) {
    const list = clones.slice(0, 5).map(({ lines, firstFile, secondFile }) => `- ${lines} lignes : ${at(firstFile)} et ${at(secondFile)}`)
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext:
      `jscpd : ${clones.length} copier-coller touchent ${file}.\n${list.join('\n')}\nFactorise si les deux blocs doivent changer ensemble ; sinon, laisse-les et dis pourquoi.` } }))
  }
} catch (error) {
  console.log(JSON.stringify({ systemMessage: `Hook jscpd en échec : ${error.message.slice(0, 300)}` }))
} finally {
  rmSync(output, { recursive: true, force: true })
}
