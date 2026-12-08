import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, contract, testService, user } from 'campus-kit/testing';

import { academicYear, enrollment } from '../src/service.js';

let service;
const alice = user();
const bob = user();
const admin = user('ADMIN');
const { fieldId, fieldName, levelId } = contract['enrollment.created'].data;
const pdf = { fileName: 'releve-bac.pdf', contentType: 'application/pdf', data: Buffer.from('%PDF-1.4 relevé').toString('base64') };
let cni = 100000;
const dossier = (extra = {}) => ({
  firstName: 'Awa', lastName: 'Ndiaye', phone: '690000000', nationalId: `CM${cni++}`, diploma: 'BAC', diplomaSeries: 'C',
  fieldId, fieldName, levelId, levelCode: 'L1', document: pdf, ...extra,
});
const apply = (who, extra) => service.call('POST', '/api/enrollments', { as: who, body: dossier(extra) });
const mine = async (who) => (await service.call('GET', '/api/enrollments/mine', { as: who })).body[0];
const approve = (id) => service.call('POST', `/api/enrollments/${id}/approve`, { as: admin, body: {} });
const pay = (id, kind) => service.deliver('payment.succeeded', { enrollmentId: id, kind });
const types = async () => (await service.emitted()).map((e) => e.type);

before(async () => { service = await testService(enrollment); });
after(() => service.close());

test('un dossier reste un brouillon tant que les frais d’étude ne sont pas payés', async () => {
  const created = await apply(alice);
  assert.deepEqual([created.status, created.body.status], [201, 'DRAFT']);
  assert.deepEqual([created.body.fullName, created.body.lastDiploma, created.body.document.fileName],
    ['Awa Ndiaye', 'Baccalauréat C', 'releve-bac.pdf']);
  assert.equal((await apply(alice)).body.code, 'ALREADY_APPLIED');
  const listed = async () => (await service.call('GET', '/api/enrollments', { as: admin })).body.map((a) => a.id);
  assert.ok(!(await listed()).includes(created.body.id), 'un brouillon n’est pas montré à l’administration');
  assert.equal((await approve(created.body.id)).body.code, 'ALREADY_DECIDED');

  await pay(created.body.id, 'DOSSIER');

  assert.equal((await mine(alice)).status, 'SUBMITTED');
  assert.ok((await listed()).includes(created.body.id));
  const events = await service.emitted();
  assert.deepEqual(events.map((e) => e.type), ['enrollment.created', 'enrollment.submitted']);
  assert.equal(events[0].data.status, 'DRAFT');
  events.forEach(assertContract);
});

test('le niveau d’entrée vient du diplôme', async () => {
  const carol = user();
  assert.equal((await apply(carol, { levelCode: 'M1' })).body.code, 'LEVEL_NOT_ALLOWED');
  assert.equal((await apply(carol, { diploma: 'LICENCE', diplomaSeries: null, levelCode: 'L1' })).body.code, 'LEVEL_NOT_ALLOWED');
  assert.equal((await apply(carol, { diploma: 'BTS_HND_DUT', diplomaSeries: 'C', levelCode: 'L3' })).status, 400);
  assert.equal((await apply(carol, { diplomaSeries: 'Z' })).status, 400);
  assert.equal((await apply(carol, { diploma: 'DOCTORAT', diplomaSeries: null })).status, 400);

  const master = await apply(carol, { diploma: 'MASTER', diplomaSeries: null, levelCode: 'M2' });
  assert.deepEqual([master.status, master.body.lastDiploma], [201, 'Master']);
});

test('l’administration peut accorder un autre niveau (équivalence)', async () => {
  const gina = user();
  const { body } = await apply(gina);
  await pay(body.id, 'DOSSIER');
  const level2 = '00000000-0000-0000-0000-00000000d002';
  assert.equal((await service.call('POST', `/api/enrollments/${body.id}/approve`, { as: admin, body: { levelId: level2 } })).status, 400);

  const approved = await service.call('POST', `/api/enrollments/${body.id}/approve`, { as: admin, body: { levelId: level2, levelCode: 'L2' } });

  assert.deepEqual([approved.body.status, approved.body.levelId, approved.body.levelCode], ['APPROVED', level2, 'L2']);
  assert.equal((await service.emitted()).at(-1).data.levelId, level2);
});

test('le justificatif est obligatoire, limité à 2 Mo et conforme à son type', async () => {
  const dan = user();
  assert.equal((await apply(dan, { document: undefined })).status, 400);
  assert.equal((await apply(dan, { document: { ...pdf, contentType: 'text/html' } })).status, 400);
  assert.equal((await apply(dan, { document: { ...pdf, contentType: 'image/png' } })).status, 400); // un PDF déguisé
  const big = Buffer.alloc(2 * 1024 * 1024 + 1, 0x20);
  big.write('%PDF');
  assert.equal((await apply(dan, { document: { ...pdf, data: big.toString('base64') } })).body.code, 'DOCUMENT_TOO_LARGE');
});

test('une CNI ne sert qu’à un dossier en cours', async () => {
  const [eve, fred] = [user(), user()];
  const first = await apply(eve, { nationalId: 'cm 123-456' });
  assert.equal(first.body.nationalId, 'CM123456');
  assert.equal((await apply(fred, { nationalId: 'CM123456' })).body.code, 'NATIONAL_ID_TAKEN');
  assert.equal((await apply(fred, { nationalId: '12' })).status, 400);
});

test('seuls le candidat et l’administration voient le justificatif', async () => {
  const { id } = await mine(alice);
  const document = (who) => fetch(`${service.base}/api/enrollments/${id}/document`, { headers: service.headers(who) });

  const own = await document(alice);
  assert.equal(own.headers.get('content-type'), 'application/pdf');
  assert.equal(await own.text(), '%PDF-1.4 relevé');
  assert.equal((await document(admin)).status, 200);
  assert.equal((await document(bob)).status, 404);
});

test('les frais d’inscription suffisent pour entrer', async () => {
  const { id } = await mine(alice);
  assert.equal((await approve(id)).body.status, 'APPROVED');

  await pay(id, 'TRANCHE_1');
  assert.equal((await mine(alice)).status, 'APPROVED');
  await pay(id, 'REGISTRATION');

  const enrolled = await mine(alice);
  assert.equal(enrolled.status, 'ENROLLED');
  assert.match(enrolled.matricule, /^\d{4}-\d{4}$/);
  const confirmed = (await service.emitted()).filter((e) => e.type === 'enrollment.confirmed');
  assert.equal(confirmed.length, 1);
  assertContract(confirmed[0]);
  assert.equal((await service.call('DELETE', `/api/enrollments/${id}`, { as: alice })).body.code, 'ENROLLED_CANNOT_WITHDRAW');
});

test('un dossier refusé peut être redéposé, et chacun ne voit que le sien', async () => {
  const { body } = await apply(bob);
  await pay(body.id, 'DOSSIER');
  const rejected = await service.call('POST', `/api/enrollments/${body.id}/reject`, { as: admin, body: { reason: 'Dossier incomplet' } });

  assert.equal(rejected.body.status, 'REJECTED');
  assert.ok((await types()).includes('enrollment.rejected'));
  assert.equal((await service.call('DELETE', `/api/enrollments/${body.id}`, { as: alice })).status, 404);
  const again = await apply(bob);
  assert.deepEqual([again.status, again.body.status], [201, 'DRAFT']); // les frais d'étude sont à repayer
});

test('un étudiant qui se réinscrit garde son matricule, sans frais d’étude ni justificatif', async () => {
  const { id, matricule } = await mine(alice);

  // L'année passe : elle se réinscrit en L2.
  await service.db.query('UPDATE applications SET academic_year = $2 WHERE id = $1', [id, '2020-2021']);
  const next = await apply(alice, { levelCode: 'L2', document: undefined });
  assert.deepEqual([next.status, next.body.status, next.body.document], [201, 'SUBMITTED', null]);
  await approve(next.body.id);
  await pay(next.body.id, 'REGISTRATION');

  assert.deepEqual([(await mine(alice)).status, (await mine(alice)).matricule], ['ENROLLED', matricule]);
});

test('l’année universitaire commence en août', () => {
  assert.equal(academicYear(new Date(2026, 6, 31)), '2025-2026');
  assert.equal(academicYear(new Date(2026, 8, 1)), '2026-2027');
});
