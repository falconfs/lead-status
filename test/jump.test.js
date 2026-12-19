import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextJumpMessageId } from '../src/jump.js';

const report = (waiting = [], blockers = []) => ({ waiting, blockers });

test('a new open point takes the current message', () => {
  assert.equal(nextJumpMessageId(null, report(['Frage']), 'msg_2'), 'msg_2');
});

test('an unchanged open point keeps the message where it first appeared', () => {
  const previous = { report: report(['Frage']), jumpMessageId: 'msg_1' };
  assert.equal(nextJumpMessageId(previous, report(['Frage']), 'msg_2'), 'msg_1');
});

test('an added point moves the jump to the current message', () => {
  const previous = { report: report(['Frage']), jumpMessageId: 'msg_1' };
  assert.equal(nextJumpMessageId(previous, report(['Frage'], ['Blocker']), 'msg_3'), 'msg_3');
});

test('without open points there is nothing to jump to', () => {
  const previous = { report: report(['Frage']), jumpMessageId: 'msg_1' };
  assert.equal(nextJumpMessageId(previous, report(), 'msg_4'), null);
});

test('a missing message id keeps whatever was known', () => {
  assert.equal(nextJumpMessageId(null, report(['Frage']), undefined), null);
});
