import cluster from 'node:cluster';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { environmentSchema } from './config/environment.js';

const RESTART_DELAY_MILLISECONDS = 1_000;

const logger = new Logger('Cluster');
const { CORE_DB_POOL } = environmentSchema.parse(process.env);
const workerCount = Math.min(availableParallelism(), CORE_DB_POOL);
const connectionsPerWorker = Math.floor(CORE_DB_POOL / workerCount);
let isStopping = false;

function startWorker(runsOrderRecovery: boolean) {
  if (isStopping) {
    return;
  }
  const worker = cluster.fork({
    CORE_DB_POOL: String(connectionsPerWorker),
    ORDER_RECOVERY: runsOrderRecovery ? 'on' : 'off',
  });
  worker.once('exit', (code, signal) => {
    if (isStopping) {
      return;
    }
    logger.error(`Processus ${worker.process.pid} arrêté (${signal ?? code}).`);
    setTimeout(startWorker, RESTART_DELAY_MILLISECONDS, runsOrderRecovery);
  });
}

function stop(signal: NodeJS.Signals) {
  isStopping = true;
  for (const worker of Object.values(cluster.workers ?? {})) {
    worker?.process.kill(signal);
  }
}

cluster.setupPrimary({ exec: join(import.meta.dirname, 'main.js') });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
for (let index = 0; index < workerCount; index += 1) {
  startWorker(index === 0);
}
