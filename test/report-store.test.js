import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { writeReport, readReportedLeads, REPORTS_FOLDER } from '../src/report-store.js';

const withFolder = async (run) => {
  const folder = mkdtempSync(join(process.cwd(), 'tmp-store-'));
  try { await run(folder); } finally { rmSync(folder, { recursive: true, force: true }); }
};

const report = { title: 'Pilot', summary: '', phases: [{ title: 'A', state: 'done' }], waiting: [], blockers: [] };

test('a written report is read back as a lead', () => withFolder(async (folder) => {
  await writeReport(folder, 'ses_a', report);
  const leads = await readReportedLeads(folder);
  assert.equal(leads.length, 1);
  assert.equal(leads[0].sessionId, 'ses_a');
  assert.equal(leads[0].done, 1);
}));

test('no reports folder means no leads', () => withFolder(async (folder) => {
  assert.deepEqual(await readReportedLeads(join(folder, 'missing')), []);
}));

test('a broken file is skipped', () => withFolder(async (folder) => {
  await writeReport(folder, 'ses_a', report);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(folder, REPORTS_FOLDER, 'ses_b.json'), '{kaputt');
  const leads = await readReportedLeads(folder);
  assert.deepEqual(leads.map((lead) => lead.sessionId), ['ses_a']);
}));

test('a session id with path characters is refused', () => withFolder(async (folder) => {
  await assert.rejects(writeReport(folder, '../evil', report));
}));

test('the jump message stays at the report where the open point first appeared', () => withFolder(async (folder) => {
  const waiting = { ...report, waiting: ['Frage'] };
  await writeReport(folder, 'ses_a', waiting, 'msg_1');
  await writeReport(folder, 'ses_a', waiting, 'msg_2');
  const [lead] = await readReportedLeads(folder);
  assert.equal(lead.jumpMessageId, 'msg_1');
  assert.ok(lead.updatedAt > 0);
}));
