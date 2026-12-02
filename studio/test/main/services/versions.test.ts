import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNewer, parseVersion } from '../../../src/main/services/versions.ts';

test('a version reads from a tag or a plain version; anything else is not one', () => {
  assert.deepEqual(parseVersion('v0.2.0'), [0, 2, 0]);
  assert.deepEqual(parseVersion('1.10.3'), [1, 10, 3]);
  assert.equal(parseVersion('latest'), null);
  assert.equal(parseVersion('v1.2'), null);
});

test('newer compares major, then minor, then patch, as numbers', () => {
  assert.equal(isNewer('v0.2.0', '0.1.0'), true);
  assert.equal(isNewer('v0.10.0', '0.9.9'), true);
  assert.equal(isNewer('v1.0.0', '0.99.99'), true);
  assert.equal(isNewer('v0.2.0', '0.2.0'), false);
  assert.equal(isNewer('v0.1.9', '0.2.0'), false);
});

test('a prerelease or an unreadable tag is never offered', () => {
  assert.equal(isNewer('v0.3.0-beta.1', '0.2.0'), false);
  assert.equal(isNewer('nightly', '0.2.0'), false);
  assert.equal(isNewer('v0.3.0', 'dev'), false);
});
