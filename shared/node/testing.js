// Outils de test : un vrai PostgreSQL embarqué (PGlite, sans Docker), le service en mémoire,
// des jetons signés et les exemples du contrat d'événements.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { PGlite } from '@electric-sql/pglite';
import jwt from 'jsonwebtoken';

import { createService } from './index.js';

export const contract = JSON.parse(readFileSync(new URL('../../contracts/events.contract.json', import.meta.url))).events;

function embedded() {
  const db = new PGlite();
  const run = (target) => async (sql, params) => (await target.query(sql, params)).rows;
  return {
    query: run(db),
    exec: (sql) => db.exec(sql),
    tx: (work) => db.transaction((tx) => work(run(tx))),
    close: () => db.close(),
  };
}

export async function testService(def) {
  const service = await createService(def, embedded());
  const server = service.app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;

  return {
    ...service,
    base,
    /** En-têtes d'une requête faite au nom de `who`, pour lire une réponse qui n'est pas du JSON. */
    headers: (who) => ({ authorization: `Bearer ${token(who)}` }),
    async call(method, path, { as, body } = {}) {
      const response = await fetch(base + path, {
        method,
        headers: {
          ...(as && { authorization: `Bearer ${token(as)}` }),
          ...(body && { 'content-type': 'application/json' }),
        },
        body: body && JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, body: text && JSON.parse(text) };
    },
    /** Livre un événement comme le ferait RabbitMQ ; par défaut, l'exemple du contrat. */
    deliver(type, data = {}, eventId = randomUUID()) {
      return service.dispatch({
        eventId, type, version: 1, occurredAt: new Date().toISOString(),
        data: { ...contract[type].data, ...data },
      });
    },
    /** Événements mis en boîte d'envoi. */
    async emitted() {
      const rows = await service.db.query('SELECT body FROM outbox ORDER BY seq');
      return rows.map((row) => JSON.parse(row.body));
    },
    async close() {
      server.close();
      await service.db.close();
    },
  };
}

export const user = (role = 'STUDENT', id = randomUUID()) =>
  ({ id, email: `${role.toLowerCase()}-${id.slice(0, 4)}@campusconnect.dev`, roles: [role] });

function token(who) {
  return jwt.sign({ email: who.email, roles: who.roles }, 'dev-secret-change-me-at-least-32-bytes!!',
    { algorithm: 'HS256', issuer: 'campusconnect-auth', subject: who.id, expiresIn: 600 });
}

/** L'événement émis a exactement les champs promis par le contrat. */
export function assertContract(event) {
  assert.ok(contract[event.type], `${event.type} absent du contrat`);
  assert.deepEqual(Object.keys(event.data).sort(), Object.keys(contract[event.type].data).sort(), event.type);
}
