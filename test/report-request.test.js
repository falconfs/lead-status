import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestReport, requestResultLabel, REPORT_REQUEST_PROMPT } from '../src/report-request.js';

const fakeSessions = (status) => {
  const sent = [];
  return {
    sent,
    status: async () => ({ status }),
    send: async (sessionId, prompt) => { sent.push({ sessionId, prompt }); return { sent: true }; },
  };
};

test('an idle session gets the request', async () => {
  const sessions = fakeSessions('idle');
  assert.deepEqual(await requestReport(sessions, 'ses_a'), { sent: true, reason: null });
  assert.deepEqual(sessions.sent, [{ sessionId: 'ses_a', prompt: REPORT_REQUEST_PROMPT }]);
});

test('a busy session gets nothing', async () => {
  const sessions = fakeSessions('busy');
  assert.deepEqual(await requestReport(sessions, 'ses_a'), { sent: false, reason: 'busy' });
  assert.deepEqual(sessions.sent, []);
});

test('a session waiting on the user gets nothing, so its open question stays open', async () => {
  const sessions = fakeSessions('waiting');
  assert.deepEqual(await requestReport(sessions, 'ses_a'), { sent: false, reason: 'waiting' });
  assert.deepEqual(sessions.sent, []);
});

test('the prompt asks for the tool and phase details', () => {
  assert.match(REPORT_REQUEST_PROMPT, /lead_status/);
});

test('each result reads as a short button label', () => {
  assert.equal(requestResultLabel({ sent: true, reason: null }), 'Angefordert');
  assert.equal(requestResultLabel({ sent: false, reason: 'busy' }), 'Session arbeitet');
  assert.equal(requestResultLabel({ sent: false, reason: 'waiting' }), 'Wartet auf dich');
  assert.equal(requestResultLabel({ sent: false, reason: 'error' }), 'Fehlgeschlagen');
});
