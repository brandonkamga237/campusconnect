import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, contract, testService, user } from 'campus-kit/testing';

import { academicYear, enrollment } from '../src/service.js';

let service;
const alice = user();
const bob = user();
const admin = user('ADMIN');
const { fieldId, fieldName, levelId, levelCode } = contract['enrollment.created'].data;
const dossier = { fullName: 'Awa Ndiaye', phone: '690000000', lastDiploma: 'Baccalauréat', fieldId, fieldName, levelId, levelCode };
const apply = (who) => service.call('POST', '/api/enrollments', { as: who, body: dossier });
const mine = async (who) => (await service.call('GET', '/api/enrollments/mine', { as: who })).body[0];
const approve = (id) => service.call('POST', `/api/enrollments/${id}/approve`, { as: admin, body: {} });
const pay = (id, kind) => service.deliver('payment.succeeded', { enrollmentId: id, kind });

before(async () => { service = await testService(enrollment); });
after(() => service.close());

test('un dossier attend la validation de l’administration', async () => {
  const created = await apply(alice);
  assert.deepEqual([created.status, created.body.status], [201, 'SUBMITTED']);
  assert.equal((await apply(alice)).body.code, 'ALREADY_APPLIED');
  assert.equal((await service.call('POST', `/api/enrollments/${created.body.id}/approve`, { as: alice })).status, 403);

  assert.equal((await approve(created.body.id)).body.status, 'APPROVED');

  assert.equal((await approve(created.body.id)).body.code, 'ALREADY_DECIDED');
  const events = await service.emitted();
  assert.deepEqual(events.map((e) => e.type), ['enrollment.created', 'enrollment.approved']);
  events.forEach(assertContract);
});

test('l’inscription exige les frais d’inscription ET la 1re tranche', async () => {
  const { id } = await mine(alice);

  await pay(id, 'REGISTRATION');
  assert.equal((await mine(alice)).status, 'APPROVED');
  await pay(id, 'TRANCHE_1');
  await pay(id, 'TRANCHE_2');

  assert.equal((await mine(alice)).status, 'ENROLLED');
  assert.match((await mine(alice)).matricule, /^\d{4}-\d{4}$/);
  const confirmed = (await service.emitted()).filter((e) => e.type === 'enrollment.confirmed');
  assert.equal(confirmed.length, 1);
  assertContract(confirmed[0]);
  assert.equal((await service.call('DELETE', `/api/enrollments/${id}`, { as: alice })).body.code, 'ENROLLED_CANNOT_WITHDRAW');
});

test('un dossier refusé peut être redéposé, et chacun ne voit que le sien', async () => {
  const { body } = await apply(bob);
  const rejected = await service.call('POST', `/api/enrollments/${body.id}/reject`, { as: admin, body: { reason: 'Dossier incomplet' } });

  assert.equal(rejected.body.status, 'REJECTED');
  assert.equal((await service.call('DELETE', `/api/enrollments/${body.id}`, { as: alice })).status, 404);
  assert.equal((await apply(bob)).status, 201);
});

test('on n’a un matricule qu’en devenant étudiant, et on le garde', async () => {
  const carol = user();
  const first = (await apply(carol)).body;
  await approve(first.id);
  assert.equal((await mine(carol)).matricule, null);
  await pay(first.id, 'REGISTRATION');
  await pay(first.id, 'TRANCHE_1');
  const { matricule } = await mine(carol);

  // L'année passe : elle se réinscrit.
  await service.db.query('UPDATE applications SET academic_year = $2 WHERE id = $1', [first.id, '2020-2021']);
  const next = (await apply(carol)).body;
  await approve(next.id);
  await pay(next.id, 'REGISTRATION');
  await pay(next.id, 'TRANCHE_1');

  assert.equal((await mine(carol)).matricule, matricule);
  assert.notEqual(matricule, (await mine(alice)).matricule);
});

test('l’année universitaire commence en août', () => {
  assert.equal(academicYear(new Date(2026, 6, 31)), '2025-2026');
  assert.equal(academicYear(new Date(2026, 8, 1)), '2026-2027');
});
