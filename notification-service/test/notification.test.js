import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { contract, testService, user } from 'campus-kit/testing';

import { notificationService } from '../src/service.js';

let service;
const mails = [];
const student = user('STUDENT', contract['payment.succeeded'].data.studentId);
const teacher = user('LECTURER', contract['course.created'].data.teacherId);
const [admin, otherAdmin] = [user('ADMIN'), user('ADMIN')];
const mine = async (who = student, query = '') => (await service.call('GET', `/api/notifications/mine${query}`, { as: who })).body;
const titles = async (who) => (await mine(who)).map((n) => n.title);
const unread = async (who) => (await service.call('GET', '/api/notifications/mine/unread', { as: who })).body.count;

before(async () => { service = await testService(notificationService(async (...mail) => mails.push(mail))); });
after(() => service.close());

test('chaque événement écouté produit au moins une notification', async () => {
  await service.deliver('course.created'); // d'abord : l'enseignant de la classe est connu
  for (const type of Object.keys(service.handlers)) await service.deliver(type);

  const all = (await service.db.query('SELECT DISTINCT title FROM notifications')).map((r) => r.title);
  assert.ok(all.length >= Object.keys(service.handlers).length - 1);
  assert.ok(mails.some(([, subject]) => subject === 'Paiement reçu'));
  assert.ok((await mine()).some((n) => n.message.includes('avant le 15 février 2027') && n.kind === 'payment' && n.link === '/payments'));
});

test('chacun reçoit ce qui le concerne : étudiant, enseignant de la classe, administration', async () => {
  // L'annulation d'inscription du contrat a retiré l'étudiant de sa classe : il y revient, puis une séance est annulée.
  await service.deliver('enrollment.confirmed');
  await service.deliver('timetable.session-cancelled');
  assert.ok((await titles(student)).includes('Séance annulée'), 'les étudiants de la classe');
  assert.deepEqual([...new Set(await titles(teacher))].filter((t) => ['Nouvelle matière', 'Nouvel étudiant', 'Séance annulée'].includes(t)).sort(),
    ['Nouvel étudiant', 'Nouvelle matière', 'Séance annulée']);
  for (const title of ['Dossier à étudier', 'Nouvel inscrit', 'Tranche en retard']) assert.ok((await titles(admin)).includes(title), title);
  assert.ok(!(await titles(student)).includes('Dossier à étudier'));
  assert.ok(!(await titles(user('LECTURER'))).length, 'un autre enseignant ne voit rien');

  const reassigned = await service.deliver('course.updated', { title: 'Architecture des microservices' });
  assert.ok(reassigned);
  assert.equal((await titles(teacher)).filter((t) => t === 'Nouvelle matière').length, 1, 'même enseignant : pas de doublon');
});

test('lire, effacer et vider ses notifications, sans toucher à celles des autres', async () => {
  const before = await unread(admin);
  assert.ok(before > 0);
  const [first] = await mine(admin);
  assert.equal((await service.call('POST', `/api/notifications/${first.id}/read`, { as: admin })).status, 204);
  assert.equal(await unread(admin), before - 1);
  assert.equal(await unread(otherAdmin), before, 'lu par un administrateur, pas par l’autre');

  assert.equal((await service.call('DELETE', `/api/notifications/${first.id}`, { as: admin })).status, 204);
  assert.ok(!(await mine(admin)).some((n) => n.id === first.id));
  assert.ok((await mine(otherAdmin)).some((n) => n.id === first.id));

  await service.call('POST', '/api/notifications/read-all', { as: student });
  assert.equal(await unread(student), 0);
  await service.deliver('grade.published');
  assert.deepEqual((await mine(student, '?unread=true')).map((n) => n.title), ['Nouvelle note']);
  assert.equal((await service.call('DELETE', '/api/notifications?read=true', { as: student })).status, 204);
  assert.deepEqual(await titles(student), ['Nouvelle note'], 'seules les lues sont vidées');
  await service.call('DELETE', '/api/notifications', { as: student });
  assert.equal((await mine(student)).length, 0);
});

test('un événement rejoué ne notifie pas deux fois ; on ne touche qu’à ses propres notifications', async () => {
  const eventId = crypto.randomUUID();
  await service.deliver('grade.published', {}, eventId);
  await service.deliver('grade.published', {}, eventId);
  assert.equal((await mine()).length, 1);

  const [own] = await mine();
  assert.equal((await service.call('POST', `/api/notifications/${own.id}/read`, { as: user() })).status, 404);
  assert.equal((await service.call('DELETE', `/api/notifications/${own.id}`, { as: user() })).status, 404);
});
