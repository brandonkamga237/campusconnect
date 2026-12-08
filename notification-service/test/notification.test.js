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
  assert.ok((await mine()).some((n) => n.message.includes('avant le 15 février 2027')));
});

test('un brouillon de dossier rappelle de payer les frais d’étude', async () => {
  const titles = async () => (await mine()).map((n) => n.title);
  await service.deliver('enrollment.created', { status: 'SUBMITTED' });
  assert.equal((await titles())[0], 'Dossier reçu');
  await service.deliver('enrollment.created');
  assert.equal((await titles())[0], 'Dossier enregistré');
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
