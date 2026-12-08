import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, contract, testService, user } from 'campus-kit/testing';

import { payment } from '../src/service.js';

let service;
const student = user('STUDENT', contract['enrollment.created'].data.studentId);
const mine = async () => (await service.call('GET', '/api/payments/mine', { as: student })).body;
const pay = (id, who = student) => service.call('POST', `/api/payments/${id}/pay`, { as: who, body: { method: 'CARD' } });

before(async () => { service = await testService(payment); });
after(() => service.close());

test('une inscription crée une facture à payer', async () => {
  await service.deliver('enrollment.created');

  const [invoice] = await mine();
  assert.deepEqual([invoice.status, invoice.amount], ['PENDING', 25000]);
});

test('le paiement publie payment.succeeded et ne se fait qu’une fois', async () => {
  const [invoice] = await mine();
  assert.equal((await pay(invoice.id, user())).status, 404); // pas sa facture

  assert.equal((await pay(invoice.id)).body.status, 'PAID');
  assert.equal((await pay(invoice.id)).body.code, 'INVOICE_NOT_PAYABLE');

  const events = await service.emitted();
  assert.equal(events.length, 1);
  assertContract(events[0]);
});

test('annuler une inscription payée signale un remboursement', async () => {
  await service.deliver('enrollment.cancelled');

  assert.equal((await mine())[0].status, 'REFUND_DUE');
});
