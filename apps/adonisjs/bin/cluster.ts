import env from '#start/env'
import { Logger } from '@adonisjs/core/logger'
import cluster from 'node:cluster'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'

const RESTART_DELAY_MILLISECONDS = 1_000

const logger = new Logger({ level: env.get('LOG_LEVEL') })
const totalConnections = env.get('CORE_DB_POOL')
const workerCount = Math.min(availableParallelism(), totalConnections)
const connectionsPerWorker = Math.floor(totalConnections / workerCount)
let isStopping = false

function startWorker(runsOrderRecovery: boolean) {
  if (isStopping) {
    return
  }
  const worker = cluster.fork({
    CORE_DB_POOL: String(connectionsPerWorker),
    ORDER_RECOVERY: runsOrderRecovery ? 'on' : 'off',
  })
  worker.once('exit', (code, signal) => {
    if (isStopping) {
      return
    }
    logger.error(`Processus ${worker.process.pid} arrêté (${signal ?? code}).`)
    setTimeout(startWorker, RESTART_DELAY_MILLISECONDS, runsOrderRecovery)
  })
}

function stopWorkers() {
  isStopping = true
  for (const worker of Object.values(cluster.workers ?? {})) {
    worker?.process.kill('SIGTERM')
  }
}

cluster.setupPrimary({ exec: join(import.meta.dirname, 'server.js') })
process.on('SIGTERM', stopWorkers)
for (let index = 0; index < workerCount; index += 1) {
  startWorker(index === 0)
}
