import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barSegments } from '../src/progress-bar.js';

test('segments follow the phase states in order', () => {
  const phases = [{ state: 'done' }, { state: 'running' }, { state: 'open' }];
  assert.deepEqual(barSegments(phases), ['done', 'running', 'open']);
});

test('no phases means no segments', () => {
  assert.deepEqual(barSegments([]), []);
});
