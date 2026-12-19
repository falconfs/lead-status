import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import plugin, { TOOL_NAME } from '../plugin/source.js';
import { readReportedLeads } from '../src/report-store.js';

const loadTool = async (options) => {
  let registered;
  await plugin.setup({
    options,
    tool: { transform: async (edit) => edit({ add: (tool) => { registered = tool; } }) },
  });
  return registered;
};

test('registers the lead_status tool', async () => {
  const tool = await loadTool({ dataDir: '/x' });
  assert.equal(tool.name, TOOL_NAME);
  assert.equal(tool.options.codemode, false);
});

test('stores a valid report for the calling session', async () => {
  const folder = mkdtempSync(join(process.cwd(), 'tmp-plugin-'));
  try {
    const tool = await loadTool({ dataDir: folder });
    const result = await tool.execute({ title: 'Pilot', phases: [{ title: 'A', state: 'running' }] }, { sessionID: 'ses_a' });
    assert.match(result.content, /gespeichert/i);
    const leads = await readReportedLeads(folder);
    assert.equal(leads[0].sessionId, 'ses_a');
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('answers an invalid report with what to fix', async () => {
  const tool = await loadTool({ dataDir: '/x' });
  await assert.rejects(tool.execute({ phases: [] }, { sessionID: 'ses_a' }), /title/);
});

test('says so when the extension service has not set the data folder yet', async () => {
  const tool = await loadTool({});
  await assert.rejects(tool.execute({ title: 'X', phases: [] }, { sessionID: 'ses_a' }), /Lead-Status/);
});

const loadToolWithSession = async (sessionInfo) => {
  let registered;
  await plugin.setup({
    options: { dataDir: '/x' },
    session: { get: async () => sessionInfo },
    tool: { transform: async (edit) => edit({ add: (tool) => { registered = tool; } }) },
  });
  return registered;
};

test('a subagent session is refused', async () => {
  const tool = await loadToolWithSession({ id: 'ses_child', parentID: 'ses_parent' });
  await assert.rejects(tool.execute({ title: 'X', phases: [] }, { sessionID: 'ses_child' }), /main session/);
});

test('a main session may report', async () => {
  const folder = mkdtempSync(join(process.cwd(), 'tmp-plugin-'));
  try {
    let registered;
    await plugin.setup({
      options: { dataDir: folder },
      session: { get: async () => ({ id: 'ses_main' }) },
      tool: { transform: async (edit) => edit({ add: (tool) => { registered = tool; } }) },
    });
    const result = await registered.execute({ title: 'X', phases: [] }, { sessionID: 'ses_main' });
    assert.match(result.content, /gespeichert/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
