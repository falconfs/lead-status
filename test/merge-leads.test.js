import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeLeads } from '../src/merge-leads.js';

const lead = (sessionId, title) => ({ sessionId, title, done: 0, total: 0, waiting: [], blockers: [], summary: '' });

test('a reported lead replaces the plan lead of the same session', () => {
  const merged = mergeLeads([lead('ses_a', 'Bericht')], [lead('ses_a', 'Plan'), lead('ses_b', 'Plan B')]);
  assert.deepEqual(merged.map((entry) => entry.title), ['Bericht', 'Plan B']);
});

test('without reports the plan leads stay', () => {
  const merged = mergeLeads([], [lead('ses_b', 'Plan B')]);
  assert.deepEqual(merged.map((entry) => entry.sessionId), ['ses_b']);
});
