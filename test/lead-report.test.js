import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReport, reportToLead, PHASE_STATES } from '../src/lead-report.js';

const validInput = {
  title: 'Example Pilot',
  summary: 'Lernkern in Arbeit',
  phases: [
    { title: 'Gerüst', state: 'done' },
    { title: 'Lernkern', state: 'running' },
    { title: 'Pilottest', state: 'open' },
  ],
  waiting: ['Teammate registrieren'],
  blockers: ['CI-Minuten aufgebraucht'],
};

test('accepts a complete report', () => {
  const result = parseReport(validInput);
  assert.equal(result.ok, true);
  assert.equal(result.report.phases.length, 3);
});

test('defaults missing lists and summary', () => {
  const result = parseReport({ title: 'X', phases: [] });
  assert.equal(result.ok, true);
  assert.deepEqual(result.report.waiting, []);
  assert.deepEqual(result.report.blockers, []);
  assert.equal(result.report.summary, '');
});

test('rejects a missing title', () => {
  const result = parseReport({ phases: [] });
  assert.equal(result.ok, false);
  assert.match(result.error, /title/);
});

test('rejects an unknown phase state and names the allowed ones', () => {
  const result = parseReport({ title: 'X', phases: [{ title: 'A', state: 'halb' }] });
  assert.equal(result.ok, false);
  for (const state of PHASE_STATES) assert.match(result.error, new RegExp(state));
});

test('rejects non-string waiting items', () => {
  const result = parseReport({ title: 'X', phases: [], waiting: [1] });
  assert.equal(result.ok, false);
  assert.match(result.error, /waiting/);
});

test('a report becomes a lead with progress', () => {
  const { report } = parseReport(validInput);
  const lead = reportToLead('ses_a', report);
  assert.equal(lead.sessionId, 'ses_a');
  assert.equal(lead.title, 'Example Pilot');
  assert.equal(lead.done, 1);
  assert.equal(lead.total, 3);
  assert.equal(lead.summary, 'Lernkern in Arbeit');
  assert.deepEqual(lead.waiting.map((item) => item.text), ['Teammate registrieren']);
  assert.deepEqual(lead.blockers, ['CI-Minuten aufgebraucht']);
});

test('a phase may carry a short detail that defaults to empty', () => {
  const withDetail = parseReport({ title: 'X', phases: [{ title: 'A', state: 'done', detail: 'Kurz erklärt.' }] });
  assert.equal(withDetail.ok, true);
  assert.equal(withDetail.report.phases[0].detail, 'Kurz erklärt.');
  const without = parseReport({ title: 'X', phases: [{ title: 'A', state: 'done' }] });
  assert.equal(without.report.phases[0].detail, '');
});

test('a phase detail over 200 characters is refused', () => {
  const result = parseReport({ title: 'X', phases: [{ title: 'A', state: 'done', detail: 'x'.repeat(201) }] });
  assert.equal(result.ok, false);
  assert.match(result.error, /detail/);
});
