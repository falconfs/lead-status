import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMarks } from '../src/status.js';

const lead = (overrides = {}) => ({
  sessionId: 'ses_lead',
  title: 'Example Pilot',
  done: 6,
  total: 11,
  waiting: [],
  blockers: [],
  updatedAt: 100,
  ...overrides,
});

test('a running lead gets a blue flag with its progress', () => {
  assert.deepEqual(buildMarks([lead()], {}), [
    { sessionId: 'ses_lead', mark: { icon: 'flag', tone: 'info', text: 'Example Pilot: 6/11' } },
  ]);
});

test('a lead waiting on the user gets a warning flag', () => {
  const [entry] = buildMarks([lead({ waiting: [{ id: 'u1', text: 'Teammate registrieren' }] })], {});
  assert.equal(entry.mark.tone, 'warning');
  assert.match(entry.mark.text, /Teammate registrieren/);
});

test('a lead with blockers gets an error flag', () => {
  assert.equal(buildMarks([lead({ blockers: ['X'] })], {})[0].mark.tone, 'error');
});

test('a freshly finished lead gets a green check', () => {
  const [entry] = buildMarks([lead({ done: 11 })], {});
  assert.equal(entry.mark.icon, 'checkbox-circle');
  assert.equal(entry.mark.tone, 'success');
});

test('a finished lead the user has seen gets no mark', () => {
  assert.deepEqual(buildMarks([lead({ done: 11 })], { ses_lead: 200 }), [{ sessionId: 'ses_lead', mark: null }]);
});

test('a long mark text is cut to the app limit', () => {
  const text = buildMarks([lead({ title: 'x'.repeat(300) })], {})[0].mark.text;
  assert.ok(text.length <= 200);
});
