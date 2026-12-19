import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAllKnowledge } from '../src/knowledge-pages.js';

const page = (plans, todos, plansTotal, todosTotal) => ({
  kind: 'knowledge',
  projectId: 'p1',
  state: 'ready',
  plans,
  todos,
  plansTotal,
  todosTotal,
  complete: false,
});

test('reads every page until plans and todos are complete', async () => {
  const pages = [
    page([{ id: 'a' }], [{ id: 't1' }], 2, 2),
    page([{ id: 'b' }], [{ id: 't2' }], 2, 2),
  ];
  const calls = [];
  const fetchPage = async (projectId, offsets) => {
    calls.push(offsets);
    return pages.shift();
  };
  const result = await readAllKnowledge(fetchPage, 'p1');
  assert.deepEqual(result.plans.map((plan) => plan.id), ['a', 'b']);
  assert.deepEqual(result.todos.map((todo) => todo.id), ['t1', 't2']);
  assert.deepEqual(calls, [
    { plansOffset: 0, todosOffset: 0 },
    { plansOffset: 1, todosOffset: 1 },
  ]);
});

test('stops when a page brings nothing new', async () => {
  const fetchPage = async () => page([], [], 5, 5);
  const result = await readAllKnowledge(fetchPage, 'p1');
  assert.deepEqual(result.plans, []);
  assert.deepEqual(result.todos, []);
});
