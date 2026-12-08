import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { contract, testService, user } from 'campus-kit/testing';

import { notificationService } from '../src/service.js';

let service;
const mails = [];
const student = user('STUDENT', contract['payment.succeeded'].data.studentId);
const mine = async () => (await service.call('GET', '/api/notifications/mine', { as: student })).body;

before(async () => { service = await testService(notificationService(async (...mail) => mails.push(mail))); });
after(() => service.close());

test('chaque événement écouté du contrat produit une notification', async () => {
  for (const type of Object.keys(service.handlers)) await service.deliver(type);

  assert.equal((await mine()).length, Object.keys(service.handlers).length);
  assert.ok(mails.some(([, subject]) => subject === 'Paiement reçu'));
});

test('un événement rejoué ne notifie pas deux fois', async () => {
  const eventId = crypto.randomUUID();
  const before = (await mine()).length;

  await service.deliver('grade.published', {}, eventId);
  await service.deliver('grade.published', {}, eventId);

  assert.equal((await mine()).length, before + 1);
});

test('on ne lit que ses propres notifications', async () => {
  const [first] = await mine();
  assert.equal((await service.call('POST', `/api/notifications/${first.id}/read`, { as: user() })).status, 404);
  assert.equal((await service.call('POST', '/api/notifications/read-all', { as: student })).status, 204);
  assert.ok((await mine()).every((n) => n.read));
});
