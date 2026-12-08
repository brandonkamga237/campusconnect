import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, contract, testService, user } from 'campus-kit/testing';

import { course } from '../src/service.js';

let service;
const admin = user('ADMIN');
const teacher = user('LECTURER');
const { courseId, ...sample } = contract['course.created'].data;
const body = { ...sample, code: 'inf301', teacherId: teacher.id, teacherEmail: teacher.email };

before(async () => { service = await testService(course); });
after(() => service.close());

test('un admin crée une matière dans une classe et publie course.created', async () => {
  const created = await service.call('POST', '/api/courses', { as: admin, body });

  assert.equal(created.status, 201);
  assert.deepEqual([created.body.code, created.body.credits, created.body.levelCode], ['INF301', 6, 'L3']);
  const [event] = await service.emitted();
  assert.equal(event.type, 'course.created');
  assertContract(event);
});

test('seul un admin crée une matière, et les données sont validées', async () => {
  assert.equal((await service.call('POST', '/api/courses', { as: user('STUDENT'), body })).status, 403);
  assert.equal((await service.call('POST', '/api/courses', { body })).status, 401);
  const invalid = await service.call('POST', '/api/courses', { as: admin, body: { ...body, semester: 3 } });
  assert.equal(invalid.body.code, 'VALIDATION_ERROR');
  assert.equal((await service.call('POST', '/api/courses', { as: admin, body })).status, 409);
});

test('la performance se calcule sur les notes finales seulement', async () => {
  const [{ id }] = (await service.call('GET', '/api/courses?mine=true', { as: teacher })).body;

  await service.deliver('grade.published', { courseId: id, final: 15 });
  await service.deliver('grade.published', { courseId: id, studentId: user().id, final: 7 });
  await service.deliver('grade.published', { courseId: id, studentId: user().id, assessment: 'CC', final: null });

  const stats = (await service.call('GET', `/api/courses/${id}/performance`, { as: teacher })).body;
  assert.deepEqual([stats.graded, stats.average, stats.successRate], [2, 11, 50]);
});
