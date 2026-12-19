// Accès à SQL Server par sqlcmd, dans le conteneur : aucun pilote à installer sur l'hôte.
import { spawn } from 'node:child_process'

const CONTAINER = process.env.MSSQL_CONTAINER ?? 'api-bench-mssql-1'
const ACCOUNTS = {
  sa: process.env.MSSQL_SA_PASSWORD ?? 'ApiBench_Local1',
  bench_api: process.env.CORE_DB_PASSWORD ?? 'ApiBench_Api1',
}

/** Exécute un lot T-SQL. Rejette avec le message de SQL Server si le lot échoue. */
export function runSql(sql, { user = 'sa', database = 'bench_core', discard = false } = {}) {
  const args = ['exec', '-i', CONTAINER, '/opt/mssql-tools18/bin/sqlcmd', '-C', '-S', 'localhost', '-U', user, '-P', ACCOUNTS[user],
    '-d', database, '-I', '-b', '-h', '-1', '-W', '-s', '\t', '-w', '65535', ...(discard ? ['-o', '/dev/null'] : [])]
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args)
    let out = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => (out += chunk))
    child.stderr.setEncoding('utf8').on('data', (chunk) => (out += chunk))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(out.trim() || `sqlcmd : code ${code}`))))
    child.stdin.end(`SET NOCOUNT ON;\n${sql}\nGO\n`)
  })
}

/** Rangées d'une requête, chaque valeur en chaîne. */
export async function query(sql, options) {
  const out = await runSql(sql, options)
  return out.split('\n').filter((line) => line.trim() !== '').map((line) => line.split('\t').map((value) => value.trim()))
}

/** Joue un fichier de database/ (chemin relatif à ce dossier). */
export const runFile = (file) => runSql(`:r /database/${file}`)
