import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveDataDir } from '../src/data-dir.js';

test('the host-provided data folder wins', () => {
  assert.equal(resolveDataDir({ OPENCHAMBER_SERVICE_DATA_DIR: '/x/data' }, '/home/u'), '/x/data');
});

test('without the variable the known extension folder under the home directory is used', () => {
  assert.equal(resolveDataDir({}, '/home/u'), '/home/u/.config/openchamber/guest-data/lead-status');
});
