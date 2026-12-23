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

test('the settings page groups every field exactly once', async () => {
  const { settingsSections, contentMatrix, DATA_DIR_FIELD } = await import('../src/settings.js');
  const listed = [
    ...settingsSections().flatMap((section) => section.fields.map((field) => field.id)),
    ...contentMatrix().flatMap((row) => [row.panel?.id, row.session?.id].filter(Boolean)),
  ];
  assert.deepEqual([...listed].sort(), SETTING_FIELDS.map((field) => field.id).sort());
  assert.ok(!listed.includes(DATA_DIR_FIELD.id));
});

test('the content matrix pairs panel and session toggles by key', async () => {
  const { contentMatrix } = await import('../src/settings.js');
  const summary = contentMatrix().find((row) => row.key === 'summary');
  assert.equal(summary.label, 'Zusammenfassung');
  assert.equal(summary.panel.id, 'panel.summary');
  assert.equal(summary.session.id, 'session.summary');
  const flag = contentMatrix().find((row) => row.key === 'flag');
  assert.equal(flag.session, null);
});

test('section fields carry labels without the scope prefix', async () => {
  const { settingsSections } = await import('../src/settings.js');
  const bar = settingsSections().flatMap((section) => section.fields).find((field) => field.id === 'session.bar');
  assert.equal(bar.label, 'Fortschrittsbalken');
});

test('a settings update keeps only declared fields with valid values', async () => {
  const { sanitizeUpdate } = await import('../src/settings.js');
  assert.deepEqual(sanitizeUpdate({ 'session.bar': 'segments', 'panel.summary': false, 'panel.projects': 'a, b', dataDir: '/x', 'panel.variant': 'nonsense', other: 1 }),
    { 'session.bar': 'segments', 'panel.summary': false, 'panel.projects': 'a, b' });
  assert.deepEqual(sanitizeUpdate(null), {});
});

test('the OpenChamber list reads in groups: panel look, session look, filter, data folder last', () => {
  const ids = manifestOptions().filter((field) => field.type !== 'boolean').map((field) => field.id);
  assert.equal(ids.at(-1), 'dataDir');
  assert.ok(ids.indexOf('session.bar') < ids.indexOf('panel.projects'));
});

test('list labels name their group with a separator', () => {
  const label = (id) => SETTING_FIELDS.find((field) => field.id === id).label;
  assert.equal(label('panel.variant'), 'Panel · Ansicht');
  assert.equal(label('panel.summary'), 'Panel · Inhalt · Zusammenfassung');
  assert.equal(label('session.summary'), 'Sitzung · Inhalt · Zusammenfassung');
  assert.equal(label('panel.projects'), 'Filter · Nur diese Projekte');
});
