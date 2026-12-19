import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOCUS_ACTION, focusItemFor, focusedSessionIdOf } from '../src/focus.js';

test('a focus item carries the session of the lead', () => {
  const item = focusItemFor({ sessionId: 'ses_a', sessionTitle: '[EX] planning', title: 'Example Pilot' });
  assert.equal(item.kind, 'session');
  assert.equal(item.action, FOCUS_ACTION);
  assert.equal(item.sessionId, 'ses_a');
  assert.equal(item.sessionTitle, '[EX] planning');
});

test('a focus item without a session title falls back to the lead title', () => {
  const item = focusItemFor({ sessionId: 'ses_a', sessionTitle: '', title: 'Example Pilot' });
  assert.equal(item.sessionTitle, 'Example Pilot');
});

test('the panel reads the session id of its focus item', () => {
  const item = focusItemFor({ sessionId: 'ses_a', sessionTitle: 'x', title: 'x' });
  assert.equal(focusedSessionIdOf(item), 'ses_a');
});

test('other items and no item focus nothing', () => {
  assert.equal(focusedSessionIdOf(null), null);
  assert.equal(focusedSessionIdOf({ kind: 'session', action: 'other', sessionId: 'ses_a', sessionTitle: 'x', directory: null }), null);
  assert.equal(focusedSessionIdOf({ kind: 'file', path: 'a.md' }), null);
});
