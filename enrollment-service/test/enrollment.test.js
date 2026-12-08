import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, contract, testService, user } from 'campus-kit/testing';

import { enrollment } from '../src/service.js';

let service;
const alice = user();
const bob = user();
const { courseId } = contract['course.created'].data;
const enroll = (who) => service.call('POST', '/api/enrollments', { as: who, body: { courseId } });

before(async () => {
  service = await testService(enrollment);
  await service.deliver('course.created', { capacity: 1 }); // le cours arrive par événement
});
after(() => service.close());

test('inscription en attente de paiement, puis capacité respectée', async () => {
  const first = await enroll(alice);
  assert.equal(first.status, 201);
  assert.equal(first.body.status, 'PENDING_PAYMENT');
  assert.equal((await enroll(alice)).body.code, 'ALREADY_ENROLLED');
  assert.equal((await enroll(bob)).body.code, 'COURSE_FULL');
  const [event] = await service.emitted();
  assert.equal(event.type, 'enrollment.created');
  assertContract(event);
});

test('le paiement confirme l’inscription, une seule fois même si le message est rejoué', async () => {
  const [mine] = (await service.call('GET', '/api/enrollments/mine', { as: alice })).body;
  const eventId = crypto.randomUUID();

  await service.deliver('payment.succeeded', { enrollmentId: mine.id }, eventId);
  await service.deliver('payment.succeeded', { enrollmentId: mine.id }, eventId);

  const events = await service.emitted();
  assert.deepEqual(events.map((e) => e.type), ['enrollment.created', 'enrollment.confirmed']);
  assertContract(events[1]);
});

test('annuler libère la place', async () => {
  const [mine] = (await service.call('GET', '/api/enrollments/mine', { as: alice })).body;
  assert.equal((await service.call('DELETE', `/api/enrollments/${mine.id}`, { as: bob })).status, 404);

  assert.equal((await service.call('DELETE', `/api/enrollments/${mine.id}`, { as: alice })).status, 204);

  assert.equal((await enroll(bob)).status, 201);
});
