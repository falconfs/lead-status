import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SETTING_FIELDS, readSettings, manifestOptions } from '../src/settings.js';

test('defaults apply when nothing is set', () => {
  const settings = readSettings({});
  assert.equal(settings.panel.variant, 'cards');
  assert.equal(settings.panel.group, 'state');
  assert.equal(settings.panel.bar, 'continuous');
  assert.equal(settings.panel.show.project, false);
  assert.equal(settings.panel.show.sessionTitle, true);
  assert.equal(settings.session.show.summary, true);
  assert.deepEqual(settings.panel.projects, []);
});

test('stored values override defaults, unknown select values fall back', () => {
  const settings = readSettings({ 'panel.variant': 'list', 'panel.group': 'nonsense', 'session.bar': 'segments', 'panel.project': true });
  assert.equal(settings.panel.variant, 'list');
  assert.equal(settings.panel.group, 'state');
  assert.equal(settings.session.bar, 'segments');
  assert.equal(settings.panel.show.project, true);
});

test('the project filter is a comma separated list', () => {
  assert.deepEqual(readSettings({ 'panel.projects': ' project-b, project-a ,' }).panel.projects, ['project-b', 'project-a']);
});

test('the manifest declares exactly the setting fields plus the data folder', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.deepEqual(manifest.openchamber.contributes.opencodePlugin.options, manifestOptions());
  assert.ok(manifestOptions().length <= 32);
});

test('every field has an id that the host accepts', () => {
  for (const field of SETTING_FIELDS) assert.match(field.id, /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/);
});

test('the declared options pass the host schema', async () => {
  const { openCodePluginContributionObjectSchema } = await import('@openchamber/sdk/schemas');
  const result = openCodePluginContributionObjectSchema.safeParse({ entry: 'plugin', options: manifestOptions() });
  assert.ok(result.success, JSON.stringify(result.error?.issues?.slice(0, 3)));
});
