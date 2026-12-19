import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLeads, USER_TODO_PREFIX } from '../src/lead-model.js';

const plan = (overrides = {}) => ({
  id: 'plan-1',
  title: 'Example Pilot',
  source: 'personal',
  createdAt: 1,
  progress: null,
  sessionId: 'ses_lead',
  ...overrides,
});

const todo = (overrides = {}) => ({
  id: 'todo-1',
  text: 'Phase',
  completed: false,
  createdAt: 1,
  planId: 'plan-1',
  dependsOn: [],
  ...overrides,
});

test('a plan without a session is no lead', () => {
  const leads = buildLeads([{ projectId: 'p1', plans: [plan({ sessionId: null })], todos: [] }]);
  assert.deepEqual(leads, []);
});

test('counts done and total todos of a lead plan', () => {
  const leads = buildLeads([
    {
      projectId: 'p1',
      plans: [plan()],
      todos: [todo({ id: 'a', completed: true }), todo({ id: 'b' }), todo({ id: 'c', completed: true })],
    },
  ]);
  assert.equal(leads.length, 1);
  assert.equal(leads[0].sessionId, 'ses_lead');
  assert.equal(leads[0].projectId, 'p1');
  assert.equal(leads[0].title, 'Example Pilot');
  assert.equal(leads[0].done, 2);
  assert.equal(leads[0].total, 3);
});

test('todos of other plans are not counted', () => {
  const leads = buildLeads([
    {
      projectId: 'p1',
      plans: [plan()],
      todos: [todo({ planId: 'other' }), todo({ id: 'x', planId: 'plan-1', completed: true })],
    },
  ]);
  assert.equal(leads[0].total, 1);
  assert.equal(leads[0].done, 1);
});

test('open user todos are waiting items without their prefix', () => {
  const leads = buildLeads([
    {
      projectId: 'p1',
      plans: [plan()],
      todos: [
        todo({ id: 'u1', text: `${USER_TODO_PREFIX} Teammate registrieren` }),
        todo({ id: 'u2', text: `${USER_TODO_PREFIX} Erledigt`, completed: true }),
        todo({ id: 'n1', text: 'Normale Phase' }),
      ],
    },
  ]);
  assert.deepEqual(leads[0].waiting, [{ id: 'u1', text: 'Teammate registrieren' }]);
});

test('a lead without todos has zero progress', () => {
  const leads = buildLeads([{ projectId: 'p1', plans: [plan()], todos: [] }]);
  assert.equal(leads[0].done, 0);
  assert.equal(leads[0].total, 0);
  assert.deepEqual(leads[0].waiting, []);
});
