import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { versionOf } from '../../../src/presentation/cli/commands/versionCommand.ts';

const PACKAGE = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string };

test('gizzy version answers the semantic version of core, the one the app shows', () => {
  assert.match(PACKAGE.version, /^\d+\.\d+\.\d+$/);
  assert.equal(versionOf(), PACKAGE.version);
});
