import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySnapshot } from '../src/snapshot.js';

const lead = (sessionId, overrides = {}) => ({
  sessionId,
  title: `Plan ${sessionId}`,
  done: 1,
  total: 2,
  waiting: [],
  blockers: [],
  updatedAt: 100,
  ...overrides,
});

test('a snapshot yields one mark per lead', () => {
  const result = applySnapshot([], [lead('ses_a')], {});
  assert.deepEqual(result.marks.map((entry) => entry.sessionId), ['ses_a']);
  assert.deepEqual(result.removedSessionIds, []);
});

test('a lead that disappeared gets its mark removed', () => {
  const result = applySnapshot(['ses_a', 'ses_b'], [lead('ses_a')], {});
  assert.deepEqual(result.removedSessionIds, ['ses_b']);
});

test('a seen finished lead loses its mark', () => {
  const result = applySnapshot([], [lead('ses_a', { done: 2 })], { ses_a: 200 });
  assert.equal(result.marks[0].mark, null);
});
