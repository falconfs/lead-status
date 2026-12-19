import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waitForNewReport } from '../src/wait-report.js';

const instantSleep = async () => {};

test('resolves as soon as the report time moves past the start', async () => {
  const times = [100, 100, 250];
  const result = await waitForNewReport({ readUpdatedAt: async () => times.shift(), since: 100, attempts: 5, sleep: instantSleep });
  assert.equal(result, true);
  assert.equal(times.length, 0);
});

test('gives up after the allowed attempts', async () => {
  let reads = 0;
  const result = await waitForNewReport({ readUpdatedAt: async () => { reads += 1; return 100; }, since: 100, attempts: 3, sleep: instantSleep });
  assert.equal(result, false);
  assert.equal(reads, 3);
});

test('a lead that did not exist before counts once it appears', async () => {
  const times = [0, 300];
  assert.equal(await waitForNewReport({ readUpdatedAt: async () => times.shift(), since: 0, attempts: 5, sleep: instantSleep }), true);
});
