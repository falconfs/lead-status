import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ageText } from '../src/age.js';

const MINUTE = 60_000;

test('ages read as minutes, hours and days', () => {
  const now = 10_000 * MINUTE;
  assert.equal(ageText(now - 30_000, now), 'vor 1 Min.');
  assert.equal(ageText(now - 12 * MINUTE, now), 'vor 12 Min.');
  assert.equal(ageText(now - 5 * 60 * MINUTE, now), 'vor 5 Std.');
  assert.equal(ageText(now - 3 * 24 * 60 * MINUTE, now), 'vor 3 T.');
});

test('an unknown time reads as empty', () => {
  assert.equal(ageText(0, 1000), '');
});
