// Socle commun des services Express : base, événements RabbitMQ, JWT, erreurs, santé, métriques, Eureka.
// Chaque service ne garde que son métier : un schéma SQL, des routes et des gestionnaires d'événements.
import { randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';

import amqp from 'amqplib';
import express from 'express';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import client from 'prom-client';

export { randomUUID };

export const EXCHANGE = 'campusconnect.events';
const DLX = 'campusconnect.events.dlx';

const env = (name, fallback) => process.env[name] ?? fallback;
const log = (service, message) => console.log(`${new Date().toISOString()} [${service}] ${message}`);

export class HttpError extends Error {
  constructor(status, code, detail) {
    super(detail);
    this.status = status;
    this.code = code;
  }
}

/** Champ obligatoire d'un corps de requête, avec son message d'erreur. */
export function required(body, field, check, expected) {
  const value = body?.[field];
  if (value === undefined || value === null || !check(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field}: ${expected}`);
  }
  return value;
}
export const isText = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 200;
export const isUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
export const isCount = (v) => Number.isInteger(v) && v >= 0;

// --- base de données ------------------------------------------------------------------------------

const BASE_SCHEMA = `
  -- Boîte d'envoi : l'événement est enregistré dans la même transaction que le changement métier,
  -- puis publié. Une panne de RabbitMQ retarde les événements sans jamais les perdre.
  CREATE TABLE IF NOT EXISTS outbox (
    seq      BIGSERIAL PRIMARY KEY,
    event_id UUID NOT NULL,
    type     TEXT NOT NULL,
    body     TEXT NOT NULL,
    sent_at  TIMESTAMPTZ
  );
  -- Événements déjà traités : RabbitMQ livre « au moins une fois », un doublon est ignoré.
  CREATE TABLE IF NOT EXISTS processed_events (event_id UUID PRIMARY KEY);
`;

export function postgres(url) {
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  return {
    query: async (sql, params) => (await pool.query(sql, params)).rows,
    exec: (sql) => pool.query(sql),
    async tx(work) {
      const conn = await pool.connect();
      try {
        await conn.query('BEGIN');
        const result = await work(async (sql, params) => (await conn.query(sql, params)).rows);
        await conn.query('COMMIT');
        return result;
      } catch (error) {
        await conn.query('ROLLBACK');
        throw error;
      } finally {
        conn.release();
      }
    },
    close: () => pool.end(),
  };
}

/** À appeler dans la transaction métier (query = celle de la transaction). */
export async function emit(query, type, data) {
  const event = { eventId: randomUUID(), type, version: 1, occurredAt: new Date().toISOString(), data };
  await query('INSERT INTO outbox (event_id, type, body) VALUES ($1, $2, $3)',
    [event.eventId, type, JSON.stringify(event)]);
}

// --- authentification -----------------------------------------------------------------------------

const JWT_SECRET = env('JWT_SECRET', 'dev-secret-change-me-at-least-32-bytes!!');

/** Vérifie le JWT d'auth-service ; avec des rôles, exige l'un d'eux. */
export function auth(...roles) {
  return (req, _res, next) => {
    const header = req.get('authorization') ?? '';
    if (!header.startsWith('Bearer ')) throw new HttpError(401, 'TOKEN_MISSING', 'A Bearer access token is required');
    let claims;
    try {
      claims = jwt.verify(header.slice(7), JWT_SECRET, { algorithms: ['HS256'], issuer: 'campusconnect-auth' });
    } catch {
      throw new HttpError(401, 'TOKEN_INVALID', 'A valid Bearer access token is required');
    }
    req.user = { id: claims.sub, email: claims.email, roles: claims.roles ?? [] };
    if (roles.length && !roles.some((role) => req.user.roles.includes(role))) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have the required role');
    }
    next();
  };
}

// --- service --------------------------------------------------------------------------------------

/**
 * @param {object} def
 * @param {string} def.name nom Eureka et nom de la file RabbitMQ
 * @param {string} def.schema SQL idempotent
 * @param {(app, db) => void} def.routes
 * @param {Record<string, (data, query, event) => Promise<void | (() => unknown)>>} [def.handlers]
 *   une fonction renvoyée est exécutée après le commit (effet externe : email…)
 * @param {string} [def.bodyLimit] taille maximale d'un corps JSON (100 ko par défaut)
 * @param {{ every: number, run: (db) => Promise<unknown> }[]} [def.tasks] travaux périodiques (en ms), lancés par start()
 */
export async function createService(def, db) {
  const { name, schema, routes, handlers = {}, bodyLimit = '100kb' } = def;
  await db.exec(BASE_SCHEMA + schema);

  const registry = new client.Registry();
  registry.setDefaultLabels({ application: name });
  client.collectDefaultMetrics({ register: registry });
  const http = new client.Histogram({
    name: 'http_server_requests_seconds', help: 'Durée des requêtes HTTP', registers: [registry],
    labelNames: ['method', 'uri', 'status'], buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  });
  const events = new client.Counter({
    name: 'campus_events_total', help: 'Événements publiés ou consommés', registers: [registry],
    labelNames: ['direction', 'type', 'outcome'],
  });

  const state = { broker: false };

  /** Traite un événement une seule fois, dans une transaction. */
  async function dispatch(event) {
    const handler = handlers[event.type] ?? handlers['#'];
    if (!handler) return false;
    const after = await db.tx(async (query) => {
      const fresh = await query(
        'INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
        [event.eventId]);
      if (!fresh.length) return false;
      return (await handler(event.data, query, event)) ?? true;
    });
    if (typeof after === 'function') {
      try {
        await after();
      } catch (error) {
        log(name, `effet après ${event.type} échoué : ${error.message}`);
      }
    }
    return after !== false;
  }

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const done = http.startTimer();
    res.on('finish', () => {
      if (req.path === '/metrics' || req.path === '/actuator/health') return;
      done({ method: req.method, uri: req.route ? req.baseUrl + req.route.path : 'UNKNOWN', status: res.statusCode });
    });
    next();
  });
  app.use(express.json({ limit: bodyLimit }));
  app.get('/actuator/health', async (_req, res) => {
    let database = 'UP';
    try {
      await db.query('SELECT 1');
    } catch {
      database = 'DOWN';
    }
    res.status(database === 'UP' ? 200 : 503)
      .json({ status: database, components: { db: database, rabbitmq: state.broker ? 'UP' : 'DOWN' } });
  });
  app.get('/metrics', async (_req, res) => res.type(registry.contentType).send(await registry.metrics()));
  routes(app, db);
  app.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Resource not found')));
  // eslint-disable-next-line no-unused-vars
  app.use((error, _req, res, _next) => {
    // 23505 : contrainte d'unicité ; 22P02 : identifiant mal formé.
    const known = error.code === '23505' ? new HttpError(409, 'ALREADY_EXISTS', 'This record already exists')
      : error.code === '22P02' ? new HttpError(400, 'VALIDATION_ERROR', 'Malformed identifier')
        : error.type === 'entity.parse.failed' ? new HttpError(400, 'VALIDATION_ERROR', 'Malformed JSON')
          : error.type === 'entity.too.large' ? new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large')
            : error;
    const status = known instanceof HttpError ? known.status : 500;
    if (status === 500) log(name, error.stack);
    res.status(status).type('application/problem+json').send(JSON.stringify({
      type: 'about:blank', status, code: status === 500 ? 'INTERNAL_ERROR' : known.code,
      detail: status === 500 ? 'Unexpected error' : known.message,
    }));
  });

  return { app, db, dispatch, state, events, handlers };
}

// --- RabbitMQ -------------------------------------------------------------------------------------

async function connectBroker(name, service, stopping) {
  const connection = await amqp.connect({
    hostname: env('RABBITMQ_HOST', 'localhost'), port: Number(env('RABBITMQ_PORT', 5672)),
    username: env('RABBITMQ_USER', 'guest'), password: env('RABBITMQ_PASSWORD', 'guest'),
  });
  let timer;
  const lost = () => {
    if (!service.state.broker) return;
    service.state.broker = false;
    clearTimeout(timer);
    log(name, 'connexion RabbitMQ perdue, reconnexion');
    if (!stopping()) retryBroker(name, service, stopping);
  };
  connection.on('error', () => {});
  connection.on('close', lost);

  const channel = await connection.createConfirmChannel();
  // Une erreur de canal ne doit pas arrêter le service : on referme la connexion pour repartir proprement.
  channel.on('error', (error) => log(name, `canal RabbitMQ : ${error.message}`));
  channel.on('close', () => connection.close().catch(() => {}));
  await channel.assertExchange(EXCHANGE, 'topic', { durable: true });

  const keys = Object.keys(service.handlers);
  if (keys.length) {
    const queue = `${name}.events`;
    await channel.assertExchange(DLX, 'direct', { durable: true });
    await channel.assertQueue(`${queue}.dlq`, { durable: true });
    await channel.bindQueue(`${queue}.dlq`, DLX, `${queue}.dlq`);
    await channel.assertQueue(queue, { durable: true, deadLetterExchange: DLX, deadLetterRoutingKey: `${queue}.dlq` });
    for (const key of keys) await channel.bindQueue(queue, EXCHANGE, key);
    await channel.prefetch(1);
    await channel.consume(queue, async (message) => {
      if (!message) return;
      const type = message.fields.routingKey;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await service.dispatch(JSON.parse(message.content.toString()));
          service.events.inc({ direction: 'consumed', type, outcome: 'ok' });
          return channel.ack(message);
        } catch (error) {
          log(name, `${type} : essai ${attempt}/3 échoué : ${error.message}`);
          await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
        }
      }
      service.events.inc({ direction: 'consumed', type, outcome: 'dead-letter' });
      channel.nack(message, false, false);
    });
  }

  service.state.broker = true;
  const relay = async () => {
    try {
      const rows = await service.db.query('SELECT seq, type, body FROM outbox WHERE sent_at IS NULL ORDER BY seq LIMIT 50');
      for (const row of rows) {
        channel.publish(EXCHANGE, row.type, Buffer.from(row.body), { persistent: true, contentType: 'application/json' });
        await channel.waitForConfirms();
        await service.db.query('UPDATE outbox SET sent_at = now() WHERE seq = $1', [row.seq]);
        service.events.inc({ direction: 'published', type: row.type, outcome: 'ok' });
      }
    } catch (error) {
      log(name, `publication différée : ${error.message}`);
    }
    if (service.state.broker) timer = setTimeout(relay, 300);
  };
  relay();
  service.close = async () => {
    clearTimeout(timer);
    await connection.close();
  };
  log(name, 'connecté à RabbitMQ');
}

function retryBroker(name, service, stopping) {
  connectBroker(name, service, stopping).catch((error) => {
    log(name, `RabbitMQ injoignable (${error.message}), nouvel essai dans 3 s`);
    if (!stopping()) setTimeout(() => retryBroker(name, service, stopping), 3000);
  });
}

// --- Eureka et configuration ----------------------------------------------------------------------

function instanceIp() {
  if (process.env.INSTANCE_HOST) return process.env.INSTANCE_HOST;
  const external = Object.values(networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal);
  return external?.address ?? '127.0.0.1';
}

function eureka(name, port) {
  const base = `${env('EUREKA_URL', 'http://localhost:8761/eureka')}/apps/${name.toUpperCase()}`;
  const ip = instanceIp();
  const id = `${ip}:${name}:${port}`;
  const register = () => fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instance: {
        instanceId: id, app: name.toUpperCase(), hostName: ip, ipAddr: ip, vipAddress: name, status: 'UP',
        port: { $: port, '@enabled': 'true' },
        healthCheckUrl: `http://${ip}:${port}/actuator/health`,
        dataCenterInfo: { '@class': 'com.netflix.appinfo.InstanceInfo$DefaultDataCenterInfo', name: 'MyOwn' },
      },
    }),
  });
  const beat = async () => {
    try {
      const response = await fetch(`${base}/${id}`, { method: 'PUT' });
      if (response.status === 404) await register();
    } catch {
      // Eureka indisponible : le prochain battement réessaiera.
    }
  };
  beat();
  const timer = setInterval(beat, 15000);
  return async () => {
    clearInterval(timer);
    await fetch(`${base}/${id}`, { method: 'DELETE' }).catch(() => {});
  };
}

async function configuredPort(name, fallback) {
  if (process.env.SERVER_PORT) return Number(process.env.SERVER_PORT);
  try {
    const url = `${env('CONFIG_SERVER_URL', 'http://localhost:8888')}/${name}/default`;
    const { propertySources } = await (await fetch(url, { signal: AbortSignal.timeout(3000) })).json();
    const source = propertySources.find((s) => s.source['server.port']);
    return Number(source?.source['server.port'] ?? fallback);
  } catch {
    return fallback; // config-server facultatif, comme pour les autres services
  }
}

/** Démarre un service : base PostgreSQL, HTTP, RabbitMQ, Eureka. */
export async function start(def) {
  const db = postgres(env('DATABASE_URL', `postgresql://campus:campus@localhost:5434/${def.name.replace('-service', '')}_db`));
  const service = await createService(def, db);
  const port = await configuredPort(def.name, def.port);
  const server = service.app.listen(port, () => log(def.name, `écoute sur ${port}`));
  let stopping = false;
  retryBroker(def.name, service, () => stopping);
  const unregister = eureka(def.name, port);
  // Plusieurs instances peuvent lancer le même travail : il doit rester sans effet s'il est déjà fait.
  const timers = (def.tasks ?? []).map(({ every, run }) => {
    const once = () => run(db).catch((error) => log(def.name, `tâche périodique échouée : ${error.message}`));
    once();
    return setInterval(once, every);
  });
  const stop = async () => {
    stopping = true;
    timers.forEach(clearInterval);
    await unregister();
    await service.close?.().catch(() => {});
    server.close();
    await db.close();
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
