import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refreshLeads } from '../src/refresh.js';

const never = () => new Promise(() => {});

test('reported leads show before the plan fallback finishes', async () => {
  const shown = [];
  const result = await refreshLeads({
    pushPlanLeads: never,
    fetchLeads: async () => [{ sessionId: 'ses_a' }],
    show: (update) => shown.push(update),
    fallbackTimeoutMs: 10,
  });
  assert.deepEqual(shown[0].leads, [{ sessionId: 'ses_a' }]);
  assert.match(result.warning, /Zeit/);
});

test('leads are fetched again after the plan fallback', async () => {
  let calls = 0;
  const shown = [];
  await refreshLeads({
    pushPlanLeads: async () => {},
    fetchLeads: async () => { calls += 1; return [{ sessionId: `ses_${calls}` }]; },
    show: (update) => shown.push(update),
  });
  assert.equal(calls, 2);
  assert.deepEqual(shown.at(-1).leads, [{ sessionId: 'ses_2' }]);
});

test('leads still load when the plan fallback fails', async () => {
  const result = await refreshLeads({
    pushPlanLeads: async () => { throw new Error('NOT_GRANTED'); },
    fetchLeads: async () => [{ sessionId: 'ses_a' }],
    show: () => {},
  });
  assert.deepEqual(result.leads, [{ sessionId: 'ses_a' }]);
  assert.match(result.warning, /NOT_GRANTED/);
});

test('a failing lead fetch is reported as error', async () => {
  const result = await refreshLeads({
    pushPlanLeads: async () => {},
    fetchLeads: async () => { throw new Error('NO_SERVICE'); },
    show: () => {},
  });
  assert.deepEqual(result.leads, []);
  assert.match(result.error, /NO_SERVICE/);
});

test('a clean refresh has neither warning nor error', async () => {
  const result = await refreshLeads({ pushPlanLeads: async () => {}, fetchLeads: async () => [], show: () => {} });
  assert.equal(result.warning, null);
  assert.equal(result.error, null);
});
