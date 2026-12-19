// node comments.mjs <dossier ou fichier>... : une rangée par bloc de commentaires, puis les totaux.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { extname } from 'node:path'

const SLASH = { line: ['//'], block: ['/*', '*/'], strings: ['"', "'"] }
const SYNTAX = {
  '.cs': SLASH,
  '.ts': { ...SLASH, strings: ['"', "'", '`'], regex: true },
  '.php': { ...SLASH, line: ['//', '#'], notLine: '#[' },
  '.sql': { line: ['--'], block: ['/*', '*/'], strings: ["'"] },
  '.py': { line: ['#'], strings: ['"""', "'''", '"', "'"] },
  '.rb': { line: ['#'], strings: ['"', "'"] },
  '.sh': { line: ['#'], strings: ['"', "'"], spaced: true },
}
for (const twin of ['.js', '.mjs']) SYNTAX[twin] = SYNTAX['.ts']
const DIRECTIVE = /^(#!|\/\/\/\s*<(reference|amd)|\/\/\s*@ts-|(\/\/|\/\*)\s*(eslint|oxlint|prettier|biome|jscpd)|#\s*(rubocop:|noqa|type:|frozen_string_literal|-\*-)|\/\/\s*@phpstan-|\/\/\s*(ReSharper|language=))/
const SKIP = /(^|\/)(node_modules|bin\/(Debug|Release)|obj|vendor|dist|build|\.venv|\.adonisjs|[Mm]igrations|wwwroot|results|\.claude)\//

/** Rend les commentaires d'un source : { line, end, text, inline }. */
function scan(source, syntax) {
  const found = []
  let at = 0, line = 1, code = false
  let last = ''
  const advance = (to) => { for (; at < to; at++) if (source[at] === '\n') { line++; code = false } }
  while (at < source.length) {
    const rest = (token) => source.startsWith(token, at)
    const char = source[at]
    if (char === '\n' || /\s/.test(char)) { advance(at + 1); continue }
    const opener = syntax.line.find(rest)
    const comment = opener && !(syntax.notLine && rest(syntax.notLine)) && !(syntax.spaced && at > 0 && !/\s/.test(source[at - 1]))
    if (comment || (syntax.block && rest(syntax.block[0]))) {
      const close = comment ? source.indexOf('\n', at) : source.indexOf(syntax.block[1], at + 2) + 2
      const end = close <= 1 ? source.length : close
      const item = { line, text: source.slice(at, end), inline: code }
      advance(end)
      found.push({ ...item, end: line })
      continue
    }
    code = true
    const quote = syntax.strings.find(rest)
    if (quote) {
      let end = at + quote.length
      while (end < source.length && !source.startsWith(quote, end)) end += source[end] === '\\' && !['.sql'].includes(syntax.name) ? 2 : 1
      advance(Math.min(end + quote.length, source.length)); code = true; last = quote
      continue
    }
    if (syntax.regex && char === '/' && !/[\w)\]]/.test(last)) {
      let end = at + 1, inClass = false
      while (end < source.length && source[end] !== '\n' && (inClass || source[end] !== '/')) {
        if (source[end] === '[') inClass = true
        if (source[end] === ']') inClass = false
        end += source[end] === '\\' ? 2 : 1
      }
      advance(end + 1); last = '/'
      continue
    }
    last = char
    advance(at + 1)
  }
  return found
}

/** Réunit les commentaires de ligne qui se suivent : c'est un seul propos à classer. */
function group(items) {
  return items.reduce((blocks, item) => {
    const previous = blocks.at(-1)
    if (previous && !item.inline && !previous.inline && previous.end + 1 === item.line && !DIRECTIVE.test(item.text) && !DIRECTIVE.test(previous.text)) {
      previous.end = item.end; previous.text += '\n' + item.text
    } else blocks.push({ ...item })
    return blocks
  }, [])
}

const targets = process.argv.slice(2)
if (targets.length === 0) { console.error('usage : node comments.mjs <dossier ou fichier>...'); process.exit(2) }
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', ...targets], { encoding: 'utf8', maxBuffer: 1e8 })
  .split('\n').filter((file) => SYNTAX[extname(file)] && !SKIP.test(file) && existsSync(file))
const totals = { files: files.length, commentLines: 0, codeLines: 0, blocks: 0, directives: 0 }
for (const file of files) {
  const source = readFileSync(file, 'utf8')
  const comments = scan(source, { ...SYNTAX[extname(file)], name: extname(file) })
  const commentOnly = comments.filter(({ inline }) => !inline).reduce((sum, { line, end }) => sum + end - line + 1, 0)
  totals.commentLines += comments.reduce((sum, { line, end }) => sum + end - line + 1, 0)
  totals.codeLines += source.split('\n').filter((text) => text.trim()).length - commentOnly
  for (const { line, end, text, inline } of group(comments)) {
    const kind = DIRECTIVE.test(text) ? 'directive' : inline ? 'fin de ligne' : 'bloc'
    totals[kind === 'directive' ? 'directives' : 'blocks']++
    console.log(`${file}:${line}${end > line ? `-${end}` : ''} | ${kind} | ${text.replace(/\s*\n\s*/g, ' ⏎ ')}`)
  }
}
const share = (100 * totals.commentLines / (totals.commentLines + totals.codeLines || 1)).toFixed(1)
console.log(`\n${totals.files} fichiers ; ${totals.commentLines} lignes de commentaire, ${totals.codeLines} lignes de code, ${share} % ; ${totals.blocks} commentaires à classer, ${totals.directives} directives`)
