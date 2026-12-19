import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { readSeen, markSeen } from '../src/seen-store.js';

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
