import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChangeNotifier, leadsSignature } from '../src/change-notifier.js';

test('the signature changes with a new report, a new turn or a seen mark', () => {
  const base = leadsSignature([{ sessionId: 'a', updatedAt: 1, turnStartedAt: 0 }], {});
  assert.notEqual(leadsSignature([{ sessionId: 'a', updatedAt: 2, turnStartedAt: 0 }], {}), base);
  assert.notEqual(leadsSignature([{ sessionId: 'a', updatedAt: 1, turnStartedAt: 5 }], {}), base);
  assert.notEqual(leadsSignature([{ sessionId: 'a', updatedAt: 1, turnStartedAt: 0 }], { a: 3 }), base);
  assert.equal(leadsSignature([{ sessionId: 'a', updatedAt: 1, turnStartedAt: 0 }], {}), base);
});

test('the notifier fires only when the signature changes, not on the first look', () => {
  const fired = [];
  const notify = createChangeNotifier(() => fired.push(1));
  notify('x');
  notify('x');
  notify('y');
  notify('y');
  notify('z');
  assert.equal(fired.length, 2);
});
