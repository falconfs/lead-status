import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progressPercent, findLeadForSession, leadDetails } from '../src/lead-view.js';
import { reportToLead, parseReport } from '../src/lead-report.js';

const lead = (sessionId, overrides = {}) => ({
  sessionId,
  title: `Plan ${sessionId}`,
  summary: '',
  done: 1,
  total: 4,
  waiting: [],
  blockers: [],
  phases: [],
  ...overrides,
});

test('progress is a whole percentage and 0 without phases', () => {
  assert.equal(progressPercent(lead('a', { done: 1, total: 4 })), 25);
  assert.equal(progressPercent(lead('a', { done: 0, total: 0 })), 0);
  assert.equal(progressPercent(lead('a', { done: 2, total: 3 })), 67);
});

test('the lead of the current session is found, others are ignored', () => {
  const leads = [lead('ses_a'), lead('ses_b')];
  assert.equal(findLeadForSession(leads, 'ses_b').sessionId, 'ses_b');
  assert.equal(findLeadForSession(leads, 'ses_c'), null);
  assert.equal(findLeadForSession(leads, undefined), null);
});

test('details keep the phases in order with their state', () => {
  const details = leadDetails(lead('a', { phases: [{ title: 'A', state: 'done' }, { title: 'B', state: 'running' }] }));
  assert.deepEqual(details.phases, [{ title: 'A', state: 'done' }, { title: 'B', state: 'running' }]);
});

test('a report keeps its phases on the lead', () => {
  const { report } = parseReport({ title: 'X', phases: [{ title: 'A', state: 'open' }] });
  assert.deepEqual(reportToLead('ses_a', report).phases, [{ title: 'A', state: 'open', detail: '' }]);
});

test('details say whether questions and blockers are stale', async () => {
  const { leadDetails } = await import('../src/lead-view.js');
  const base = { sessionId: 'ses_a', title: 't', summary: '', done: 0, total: 1, phases: [], waiting: [{ text: 'q' }], blockers: [], updatedAt: 100 };
  assert.equal(leadDetails({ ...base, turnStartedAt: 200 }).stale, true);
  assert.equal(leadDetails(base).stale, false);
});
