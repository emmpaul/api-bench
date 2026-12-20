import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const ceilingsFile = new URL('comment-ceiling.json', import.meta.url)
const ceilings = JSON.parse(readFileSync(ceilingsFile, 'utf8'))

const countCommentLines = (folder) => {
  const inventory = execFileSync('node', ['.claude/skills/delete-comment/comments.mjs', folder], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 })
  return Number(/ (\d+) lignes de commentaire/.exec(inventory)[1])
}
const counted = Object.entries(ceilings).map(([folder, ceiling]) => ({ folder, ceiling, lines: countCommentLines(folder) }))

const exceeded = counted.filter(({ ceiling, lines }) => lines > ceiling)
for (const { folder, ceiling, lines } of exceeded) console.error(`${folder} : ${lines} lignes de commentaire, plafond ${ceiling}`)
if (exceeded.length > 0) process.exitCode = 1
else if (process.argv.includes('--lower')) {
  writeFileSync(ceilingsFile, JSON.stringify(Object.fromEntries(counted.map(({ folder, lines }) => [folder, lines])), null, 2) + '\n')
}
