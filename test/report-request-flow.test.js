import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runReportRequest } from '../src/report-request-flow.js';

const collect = () => {
  const labels = [];
  return { labels, showLabel: (label, temporary) => labels.push([label, temporary]) };
};

test('a refused request shows the reason and does not reload', async () => {
  const { labels, showLabel } = collect();
  let reloads = 0;
  await runReportRequest({ send: async () => ({ sent: false, reason: 'busy' }), reload: async () => { reloads += 1; }, updatedAt: () => 1, showLabel });
  assert.deepEqual(labels.at(-1), ['Session arbeitet', true]);
  assert.equal(reloads, 0);
});

test('a sent request reloads until the report is newer', async () => {
  const { labels, showLabel } = collect();
  let time = 1;
  await runReportRequest({ send: async () => ({ sent: true, reason: null }), reload: async () => { time = 5; }, updatedAt: () => time, showLabel });
  assert.deepEqual(labels.map(([label]) => label), ['Sendet …', 'Wartet auf Meldung …', 'Aktualisiert']);
});

test('a failing send ends with an error label', async () => {
  const { labels, showLabel } = collect();
  await runReportRequest({ send: async () => { throw new Error('x'); }, reload: async () => {}, updatedAt: () => 1, showLabel });
  assert.deepEqual(labels.at(-1), ['Fehlgeschlagen', true]);
});
