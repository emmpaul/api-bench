// Service de paiement simulé. Un seul fichier, aucune dépendance, tout en mémoire.
//
// Réglages (variables d'environnement, puis à chaud par PUT /config) :
//   LATENCY_MS    latence de POST /charges, en millisecondes (300)
//   DECLINE_RATE  part des paiements refusés (0.02)
//   TIMEOUT_RATE  part des délais dépassés (0.01), moitié encaissés, moitié perdus
//
// Les montants restent des chaînes du début à la fin.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const HOLD_MS = 10_000;
const MAX_BODY_BYTES = 16 * 1024;
const EXPORT_BATCH = 500;

const FORCED_OUTCOMES = {
  tok_ok: 'approved',
  tok_declined: 'declined',
  tok_timeout_charged: 'timeout_charged',
  tok_timeout_lost: 'timeout_lost',
};

const CONFIG_RULES = {
  latencyMs: (value) => Number.isInteger(value) && value >= 0 && value <= 60_000,
  declineRate: (value) => Number.isFinite(value) && value >= 0 && value <= 1,
  timeoutRate: (value) => Number.isFinite(value) && value >= 0 && value <= 1,
};

class InvalidRequest extends Error {}

export function createPaymentServer(initialConfig) {
  let config = mergeConfig({ latencyMs: 300, declineRate: 0.02, timeoutRate: 0.01 }, initialConfig);

  // orderNumber -> { chargeId, orderNumber, amount, status }
  const charges = new Map();
  // Demandes perdues : rien n'est encaissé, GET /charges/{n} répond 404.
  const lost = new Set();

  function drawOutcome(paymentToken) {
    if (Object.hasOwn(FORCED_OUTCOMES, paymentToken)) return FORCED_OUTCOMES[paymentToken];
    const draw = Math.random();
    if (draw < config.timeoutRate / 2) return 'timeout_charged';
    if (draw < config.timeoutRate) return 'timeout_lost';
    if (draw < config.timeoutRate + config.declineRate) return 'declined';
    return 'approved';
  }

  // L'issue est enregistrée ici, de façon synchrone et avant toute attente : deux envois
  // simultanés du même orderNumber ne peuvent donc pas tirer deux issues.
  function registerCharge({ orderNumber, amount, paymentToken }) {
    const known = charges.get(orderNumber);
    if (known) return { charge: known, held: false };
    if (lost.has(orderNumber)) return { charge: null, held: true };

    const outcome = drawOutcome(paymentToken);
    if (outcome === 'timeout_lost') {
      lost.add(orderNumber);
      return { charge: null, held: true };
    }
    const charge = {
      chargeId: `ch_${randomUUID()}`,
      orderNumber,
      amount,
      status: outcome === 'declined' ? 'declined' : 'approved',
    };
    charges.set(orderNumber, charge);
    return { charge, held: outcome === 'timeout_charged' };
  }

  async function postCharge(req, res) {
    const { charge, held } = registerCharge(parseCharge(await readJson(req)));
    if (held) {
      respondLater(res, HOLD_MS, 504, { error: 'timeout', message: 'Délai dépassé.' });
      return;
    }
    respondLater(res, config.latencyMs, charge.status === 'approved' ? 201 : 402, charge);
  }

  function getCharge(res, orderNumber) {
    const charge = charges.get(orderNumber);
    if (charge) sendJson(res, 200, charge);
    else sendError(res, 404, 'charge_not_found');
  }

  // Export par lots : un gros tableau ne doit pas bloquer les paiements en cours.
  async function exportCharges(res) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    let batch = [];
    let separator = '[';
    const flush = async () => {
      const chunk = separator + batch.join(',');
      separator = ',';
      batch = [];
      if (!res.write(chunk)) await drained(res);
      await new Promise(setImmediate);
    };
    for (const charge of charges.values()) {
      batch.push(JSON.stringify(charge));
      if (batch.length === EXPORT_BATCH) await flush();
      if (res.destroyed) return;
    }
    if (batch.length > 0) await flush();
    res.end(separator === '[' ? '[]' : ']');
  }

  async function route(req, res) {
    const path = req.url.split('?', 1)[0];
    const key = `${req.method} ${path}`;
    if (key === 'POST /charges') return postCharge(req, res);
    if (key === 'GET /charges') return exportCharges(res);
    if (req.method === 'GET' && path.startsWith('/charges/')) {
      return getCharge(res, decodePath(path.slice('/charges/'.length)));
    }
    if (key === 'GET /health') {
      return sendJson(res, 200, { status: 'ok', charges: charges.size, lost: lost.size });
    }
    if (key === 'GET /config') return sendJson(res, 200, config);
    if (key === 'PUT /config') {
      config = mergeConfig(config, await readJson(req));
      return sendJson(res, 200, config);
    }
    if (key === 'POST /reset') {
      charges.clear();
      lost.clear();
      req.resume();
      return sendJson(res, 200, { status: 'ok' });
    }
    return sendError(res, 404, 'not_found');
  }

  const server = createServer((req, res) => {
    route(req, res).catch((error) => {
      if (res.headersSent || res.destroyed) return res.destroy();
      if (error instanceof InvalidRequest) return sendError(res, 400, 'invalid_request', error.message);
      console.error(error);
      return sendError(res, 500, 'internal_error');
    });
  });
  // Plus long que les pools des clients : sinon le service ferme une connexion
  // au moment où l'app la réutilise, et un ECONNRESET passe pour un délai dépassé.
  server.keepAliveTimeout = 75_000;
  return server;
}

function mergeConfig(current, changes) {
  if (!isObject(changes)) throw new InvalidRequest('Objet JSON attendu.');
  for (const [name, value] of Object.entries(changes)) {
    if (!Object.hasOwn(CONFIG_RULES, name) || !CONFIG_RULES[name](value)) {
      throw new InvalidRequest(`Réglage invalide : ${name}.`);
    }
  }
  const merged = { ...current, ...changes };
  if (merged.declineRate + merged.timeoutRate > 1) {
    throw new InvalidRequest('declineRate + timeoutRate dépasse 1.');
  }
  return merged;
}

function parseCharge(body) {
  const { orderNumber, amount, paymentToken } = isObject(body) ? body : {};
  if (typeof orderNumber !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(orderNumber)) {
    throw new InvalidRequest('orderNumber invalide.');
  }
  if (typeof amount !== 'string' || !/^\d{1,10}\.\d{2}$/.test(amount) || /^0+\.00$/.test(amount)) {
    throw new InvalidRequest('amount invalide : chaîne positive à deux décimales attendue.');
  }
  if (typeof paymentToken !== 'string' || paymentToken.length < 1 || paymentToken.length > 64) {
    throw new InvalidRequest('paymentToken invalide.');
  }
  return { orderNumber, amount, paymentToken };
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decodePath(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    throw new InvalidRequest('Chemin invalide.');
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= MAX_BODY_BYTES) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > MAX_BODY_BYTES) return reject(new InvalidRequest('Corps trop long.'));
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new InvalidRequest('JSON invalide.'));
      }
    });
    req.on('error', reject);
  });
}

function drained(res) {
  return new Promise((resolve) => {
    res.once('drain', resolve);
    res.once('close', resolve);
  });
}

function respondLater(res, delayMs, status, body) {
  const timer = setTimeout(() => sendJson(res, status, body), delayMs);
  // L'app abandonne après 3 s : inutile de garder la minuterie d'une connexion fermée.
  res.once('close', () => clearTimeout(timer));
}

function sendJson(res, status, body) {
  if (res.destroyed) return;
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendError(res, status, error, message = error) {
  sendJson(res, status, { error, message });
}

function configFromEnv(env) {
  const names = { latencyMs: 'LATENCY_MS', declineRate: 'DECLINE_RATE', timeoutRate: 'TIMEOUT_RATE' };
  return Object.fromEntries(
    Object.entries(names)
      .filter(([, variable]) => env[variable])
      .map(([name, variable]) => [name, Number(env[variable])]),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT || 5100);
  const server = createPaymentServer(configFromEnv(process.env));
  server.listen({ port, host: '0.0.0.0', backlog: 4096 }, () => {
    console.log(`Paiement simulé sur le port ${port}`);
  });
  // Node est le processus 1 du conteneur : sans ceci, `docker stop` attend 10 s.
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0));
}
