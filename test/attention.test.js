import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attentionOf, freshSessionIds, groupLeads, isFreshDone, isStale } from '../src/attention.js';

const lead = (sessionId, overrides = {}) => ({
  sessionId,
  title: sessionId,
  project: 'p',
  done: 1,
  total: 2,
  waiting: [],
  blockers: [],
  updatedAt: 100,
  ...overrides,
});

test('blocked beats waiting beats fresh beats running', () => {
  assert.equal(attentionOf(lead('a', { blockers: ['x'], waiting: ['y'] }), {}), 'blocked');
  assert.equal(attentionOf(lead('a', { waiting: ['y'] }), {}), 'waiting');
  assert.equal(attentionOf(lead('a', { done: 2 }), {}), 'fresh');
  assert.equal(attentionOf(lead('a'), {}), 'running');
});

test('a finished lead is fresh until seen after its last report', () => {
  const done = lead('a', { done: 2, updatedAt: 100 });
  assert.equal(isFreshDone(done, {}), true);
  assert.equal(isFreshDone(done, { a: 150 }), false);
  assert.equal(isFreshDone(done, { a: 50 }), true);
  assert.equal(attentionOf(done, { a: 150 }), 'done');
});

test('a lead without phases is running, not done', () => {
  assert.equal(attentionOf(lead('a', { done: 0, total: 0 }), {}), 'running');
});

test('grouping by state orders attention first and puts done last, collapsed', () => {
  const leads = [lead('run'), lead('done', { done: 2 }), lead('wait', { waiting: ['q'] })];
  const groups = groupLeads(leads, { group: 'state', sort: 'updated' }, { done: 999 });
  assert.deepEqual(groups.map((group) => group.id), ['waiting', 'running', 'done']);
  assert.equal(groups.at(-1).collapsible, true);
});

test('sorting applies inside a group only', () => {
  const leads = [lead('b', { title: 'B' }), lead('a', { title: 'A' }), lead('c', { title: 'C', blockers: ['x'] })];
  const groups = groupLeads(leads, { group: 'none', sort: 'alpha' }, {});
  assert.deepEqual(groups[0].leads.map((entry) => entry.sessionId), ['c', 'a', 'b']);
});

test('grouping by project keeps done leads in a shared last group', () => {
  const leads = [lead('a', { project: 'x' }), lead('b', { project: 'y' }), lead('c', { project: 'x', done: 2 })];
  const groups = groupLeads(leads, { group: 'project', sort: 'updated' }, { c: 999 });
  assert.deepEqual(groups.map((group) => group.label), ['x', 'y', 'Fertig']);
});

test('sorting by progress puts the least done first', () => {
  const leads = [lead('a', { done: 2, total: 4 }), lead('b', { done: 0, total: 4 })];
  const groups = groupLeads(leads, { group: 'none', sort: 'progress' }, {});
  assert.deepEqual(groups[0].leads.map((entry) => entry.sessionId), ['b', 'a']);
});

test('a lead whose session worked on after the report has stale questions and blockers', () => {
  const stale = lead('a', { blockers: ['x'], waiting: ['y'], updatedAt: 100, turnStartedAt: 200 });
  assert.equal(isStale(stale), true);
  assert.equal(attentionOf(stale, {}), 'running');
  assert.equal(attentionOf(lead('a', { done: 2, waiting: ['y'], updatedAt: 100, turnStartedAt: 200 }), {}), 'fresh');
});

test('a report written during the turn is current', () => {
  const current = lead('a', { blockers: ['x'], updatedAt: 300, turnStartedAt: 200 });
  assert.equal(isStale(current), false);
  assert.equal(attentionOf(current, {}), 'blocked');
  assert.equal(isStale(lead('a')), false);
});

test('fresh leads are listed for marking all as seen', () => {
  const leads = [lead('a', { done: 2 }), lead('b'), lead('c', { done: 2 }), lead('d', { done: 2, updatedAt: 50 })];
  assert.deepEqual(freshSessionIds(leads, { d: 60 }), ['a', 'c']);
});
