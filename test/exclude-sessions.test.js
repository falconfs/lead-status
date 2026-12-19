import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excludeSessions, subagentIdsOf, sessionInfoOf, withSessionInfo } from '../src/exclude-sessions.js';

test('leads of excluded sessions are dropped', () => {
  const leads = [{ sessionId: 'ses_a' }, { sessionId: 'ses_b' }];
  assert.deepEqual(excludeSessions(leads, ['ses_b']), [{ sessionId: 'ses_a' }]);
});

test('subagent ids are the sessions with a parent', () => {
  const sessions = [{ id: 'ses_a', parentId: null }, { id: 'ses_b', parentId: 'ses_a' }, { id: 'ses_c' }];
  assert.deepEqual(subagentIdsOf(sessions), ['ses_b']);
});

test('session info holds title and project name by id', () => {
  const sessions = [{ id: 'ses_a', title: '[EX] planning' }, { id: 'ses_b' }];
  assert.deepEqual(sessionInfoOf(sessions, 'project-a'), {
    ses_a: { title: '[EX] planning', project: 'project-a' },
    ses_b: { title: '', project: 'project-a' },
  });
});

test('a lead gets title and project of its session, or empty values', () => {
  const leads = [{ sessionId: 'ses_a' }, { sessionId: 'ses_x' }];
  assert.deepEqual(withSessionInfo(leads, { ses_a: { title: '[EX] planning', project: 'project-a' } }), [
    { sessionId: 'ses_a', sessionTitle: '[EX] planning', project: 'project-a' },
    { sessionId: 'ses_x', sessionTitle: '', project: '' },
  ]);
});
