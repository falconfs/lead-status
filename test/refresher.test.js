import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRefresher } from '../src/refresher.js';

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

test('an idle trigger runs once', async () => {
  let runs = 0;
  const trigger = createRefresher(async () => { runs += 1; });
  await trigger();
  assert.equal(runs, 1);
});

test('triggers during a run are not lost but coalesced into one more run', async () => {
  let runs = 0;
  const gate = deferred();
  const trigger = createRefresher(async () => {
    runs += 1;
    if (runs === 1) await gate.promise;
  });
  const first = trigger();
  trigger();
  trigger();
  gate.resolve();
  await first;
  assert.equal(runs, 2);
});

test('the busy state is reported at start and end', async () => {
  const states = [];
  const trigger = createRefresher(async () => {}, (busy) => states.push(busy));
  await trigger();
  assert.deepEqual(states, [true, false]);
});

test('a failed run does not block the next trigger', async () => {
  let runs = 0;
  const trigger = createRefresher(async () => {
    runs += 1;
    if (runs === 1) throw new Error('boom');
  });
  await trigger();
  await trigger();
  assert.equal(runs, 2);
});
