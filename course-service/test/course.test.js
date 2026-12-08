import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { assertContract, testService, user } from 'campus-kit/testing';

import { course } from '../src/service.js';

let service;
const admin = user('ADMIN');
const teacher = user('LECTURER');
const body = { code: 'inf301', title: 'Microservices', capacity: 30, fee: 25000, teacherId: teacher.id, teacherEmail: teacher.email };

before(async () => { service = await testService(course); });
after(() => service.close());

test('un admin crée un cours et publie course.created', async () => {
  const created = await service.call('POST', '/api/courses', { as: admin, body });

  assert.equal(created.status, 201);
  assert.equal(created.body.code, 'INF301');
  const [event] = await service.emitted();
  assert.equal(event.type, 'course.created');
  assertContract(event);
});

test('seul un admin crée un cours, et les données sont validées', async () => {
  assert.equal((await service.call('POST', '/api/courses', { as: user('STUDENT'), body })).status, 403);
  assert.equal((await service.call('POST', '/api/courses', { body })).status, 401);
  const invalid = await service.call('POST', '/api/courses', { as: admin, body: { ...body, capacity: 0 } });
  assert.equal(invalid.body.code, 'VALIDATION_ERROR');
  const duplicate = await service.call('POST', '/api/courses', { as: admin, body });
  assert.equal(duplicate.status, 409);
});

test('la performance se calcule à partir des notes publiées', async () => {
  const [{ id }] = (await service.call('GET', '/api/courses', { as: teacher })).body;

  await service.deliver('grade.published', { courseId: id, score: 15 });
  await service.deliver('grade.published', { courseId: id, studentId: user().id, score: 7 });

  const stats = (await service.call('GET', `/api/courses/${id}/performance`, { as: teacher })).body;
  assert.deepEqual([stats.graded, stats.average, stats.successRate], [2, 11, 50]);
});
