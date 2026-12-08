import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, contract, testService, user } from 'campus-kit/testing';

import { payment, remindOverdue } from '../src/service.js';

let service;
const student = user('STUDENT', contract['enrollment.approved'].data.studentId);
const admin = user('ADMIN');
const mine = async () => (await service.call('GET', '/api/payments/mine', { as: student })).body;
const bill = async (kind) => (await mine()).find((b) => b.kind === kind);
const pay = (id, who = student, method = 'CARD') => service.call('POST', `/api/payments/${id}/pay`, { as: who, body: { method } });
const amounts = { DOSSIER: 2000, REGISTRATION: 50000, TRANCHE_1: 100000, TRANCHE_2: 100000 };
const setFees = (body, who = admin) => service.call('PUT', '/api/payments/fees', { as: who, body: { ...amounts, ...body } });
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

before(async () => { service = await testService(payment); });
after(() => service.close());

test('un brouillon de dossier crée les frais d’étude ; un dossier transmis directement, rien', async () => {
  await service.deliver('enrollment.created');
  await service.deliver('enrollment.created', { enrollmentId: '00000000-0000-0000-0000-00000000e0ff', status: 'SUBMITTED' });

  assert.deepEqual((await mine()).map((b) => [b.kind, b.amount, b.status]), [['DOSSIER', 2000, 'PENDING']]);
  assert.equal((await pay((await bill('DOSSIER')).id)).body.status, 'PAID');
});

test('un dossier validé crée les frais d’inscription et les deux tranches, avec leur échéance', async () => {
  await setFees({ dueDates: { TRANCHE_1: day(30), TRANCHE_2: day(120) } });
  await service.deliver('enrollment.approved');

  assert.deepEqual((await mine()).map((b) => [b.kind, b.amount, b.status, b.dueDate]), [
    ['DOSSIER', 2000, 'PAID', null], ['REGISTRATION', 50000, 'PENDING', null],
    ['TRANCHE_1', 100000, 'PENDING', day(30)], ['TRANCHE_2', 100000, 'PENDING', day(120)],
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

  const events = await service.emitted();
  assert.deepEqual(events.map((e) => e.data.kind), ['DOSSIER', 'TRANCHE_1', 'REGISTRATION']);
  events.forEach(assertContract);
});

test('pas de retard avant l’inscription, puis 30 jours de grâce après', async () => {
  await setFees({ dueDates: { TRANCHE_1: day(-40), TRANCHE_2: day(-10) } });
  assert.equal((await bill('TRANCHE_2')).overdue, false, 'dossier validé mais pas encore inscrit');
  assert.equal(await remindOverdue(service.db), 0);

  await service.deliver('enrollment.confirmed');
  const fresh = await bill('TRANCHE_2');
  assert.deepEqual([fresh.dueDate, fresh.overdue], [day(30), false]); // inscrit aujourd'hui : encore 30 jours
  assert.equal(await remindOverdue(service.db), 0);
});

test('une tranche échue est signalée une seule fois, puis de nouveau si l’échéance change', async () => {
  // Le délai de grâce est passé : l'inscription date de deux mois.
  await service.db.query(`UPDATE bills SET grace_until = CURRENT_DATE - 30`);
  const late = await bill('TRANCHE_2');
  assert.deepEqual([late.dueDate, late.overdue], [day(-10), true]);
  assert.equal((await bill('TRANCHE_1')).overdue, false); // déjà payée
  assert.equal((await bill('REGISTRATION')).dueDate, null); // pas d'échéance pour l'inscription

  assert.equal(await remindOverdue(service.db), 1);
  assert.equal(await remindOverdue(service.db), 0);
  const [reminder] = (await service.emitted()).filter((e) => e.type === 'payment.overdue');
  assertContract(reminder);
  assert.deepEqual([reminder.data.kind, reminder.data.dueDate], ['TRANCHE_2', day(-10)]);

  await setFees({ dueDates: { TRANCHE_1: day(-40), TRANCHE_2: day(-5) } });
  assert.equal(await remindOverdue(service.db), 1);
  await setFees({ dueDates: { TRANCHE_1: null, TRANCHE_2: null } });
  assert.equal((await bill('TRANCHE_2')).overdue, false);
});

test('seul un admin change les montants, et les échéances restent dans l’ordre', async () => {
  assert.equal((await setFees({}, student)).status, 403);
  assert.equal((await setFees({ dueDates: { TRANCHE_1: day(60), TRANCHE_2: day(10) } })).body.code, 'DUE_DATES_ORDER');
  assert.equal((await setFees({ dueDates: { TRANCHE_1: '15/01/2027' } })).status, 400);

  const updated = await setFees({ REGISTRATION: 60000 });

  assert.deepEqual(updated.body.map((f) => [f.kind, f.amount]),
    [['DOSSIER', 2000], ['REGISTRATION', 60000], ['TRANCHE_1', 100000], ['TRANCHE_2', 100000]]);
});

test('annuler une inscription signale les remboursements, sauf les frais d’étude', async () => {
  await service.deliver('enrollment.cancelled');

  assert.deepEqual((await mine()).map((b) => [b.kind, b.status]), [
    ['DOSSIER', 'PAID'], ['REGISTRATION', 'REFUND_DUE'], ['TRANCHE_1', 'REFUND_DUE'], ['TRANCHE_2', 'CANCELLED'],
  ]);
});
