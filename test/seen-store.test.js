import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { readSeen, markSeen, markAllSeen } from '../src/seen-store.js';

const withFolder = async (run) => {
  const folder = mkdtempSync(join(process.cwd(), 'tmp-seen-'));
  try { await run(folder); } finally { rmSync(folder, { recursive: true, force: true }); }
};

test('nothing is seen at first', () => withFolder(async (folder) => {
  assert.deepEqual(await readSeen(folder), {});
}));

test('a seen session is stored with its time', () => withFolder(async (folder) => {
  await markSeen(folder, 'ses_a', 500);
  assert.deepEqual(await readSeen(folder), { ses_a: 500 });
}));

test('a session id with path characters is refused', () => withFolder(async (folder) => {
  await assert.rejects(markSeen(folder, '../x', 1));
}));

test('several sessions can be marked seen at once', () => withFolder(async (folder) => {
  await markSeen(folder, 'ses_a', 100);
  await markAllSeen(folder, ['ses_b', 'ses_c'], 500);
  assert.deepEqual(await readSeen(folder), { ses_a: 100, ses_b: 500, ses_c: 500 });
}));

test('marking several refuses the whole batch on one bad id', () => withFolder(async (folder) => {
  await assert.rejects(markAllSeen(folder, ['ses_b', '../x'], 1));
  assert.deepEqual(await readSeen(folder), {});
}));
