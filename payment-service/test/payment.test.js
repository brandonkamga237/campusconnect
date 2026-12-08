import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, contract, testService, user } from 'campus-kit/testing';

import { payment } from '../src/service.js';

let service;
const student = user('STUDENT', contract['enrollment.approved'].data.studentId);
const admin = user('ADMIN');
const mine = async () => (await service.call('GET', '/api/payments/mine', { as: student })).body;
const bill = async (kind) => (await mine()).find((b) => b.kind === kind);
const pay = (id, who = student, method = 'CARD') => service.call('POST', `/api/payments/${id}/pay`, { as: who, body: { method } });

before(async () => { service = await testService(payment); });
after(() => service.close());

test('un dossier validé crée les frais d’inscription et les deux tranches', async () => {
  await service.deliver('enrollment.approved');

  assert.deepEqual((await mine()).map((b) => [b.kind, b.amount, b.status]), [
    ['REGISTRATION', 50000, 'PENDING'], ['TRANCHE_1', 100000, 'PENDING'], ['TRANCHE_2', 100000, 'PENDING'],
  ]);
});

test('les tranches se paient dans l’ordre, une seule fois chacune', async () => {
  const second = await bill('TRANCHE_2');
  assert.equal((await pay(second.id)).body.code, 'PREVIOUS_TRANCHE_UNPAID');
  const first = await bill('TRANCHE_1');
  assert.equal((await pay(first.id, user())).status, 404); // pas sa facture
  assert.equal((await pay(first.id, student, 'CASH')).status, 400); // les espèces passent par le guichet

  assert.equal((await pay(first.id)).body.status, 'PAID');
  assert.equal((await pay(first.id)).body.code, 'INVOICE_NOT_PAYABLE');
  assert.equal((await pay((await bill('REGISTRATION')).id, admin, 'CASH')).body.status, 'PAID');
  assert.equal((await pay(second.id)).status, 200);

  const events = await service.emitted();
  assert.equal(events.length, 3);
  events.forEach(assertContract);
});

test('seul un admin change les montants', async () => {
  const body = { REGISTRATION: 60000, TRANCHE_1: 100000, TRANCHE_2: 100000 };
  assert.equal((await service.call('PUT', '/api/payments/fees', { as: student, body })).status, 403);

  const updated = await service.call('PUT', '/api/payments/fees', { as: admin, body });

  assert.equal(updated.body[0].amount, 60000);
});

test('annuler une inscription signale les remboursements', async () => {
  await service.deliver('enrollment.cancelled');

  assert.ok((await mine()).every((b) => b.status === 'REFUND_DUE'));
});
