import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { readTurns, recordTurnStart, withTurns } from '../src/turn-store.js';

const withFolder = async (run) => {
  const folder = mkdtempSync(join(process.cwd(), 'tmp-turns-'));
  try { await run(folder); } finally { rmSync(folder, { recursive: true, force: true }); }
};

test('no turn is known at first', () => withFolder(async (folder) => {
  assert.deepEqual(await readTurns(folder), {});
}));

test('the latest turn start per session is stored', () => withFolder(async (folder) => {
  await recordTurnStart(folder, 'ses_a', 500);
  await recordTurnStart(folder, 'ses_a', 300);
  await recordTurnStart(folder, 'ses_b', 100);
  assert.deepEqual(await readTurns(folder), { ses_a: 500, ses_b: 100 });
}));

test('a session id with path characters is refused', () => withFolder(async (folder) => {
  await assert.rejects(recordTurnStart(folder, '../x', 1));
}));

test('leads carry the start of their latest turn', () => {
  const leads = withTurns([{ sessionId: 'ses_a' }, { sessionId: 'ses_b' }], { ses_a: 700 });
  assert.equal(leads[0].turnStartedAt, 700);
  assert.equal(leads[1].turnStartedAt, 0);
});
