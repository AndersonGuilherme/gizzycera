import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RENDER_VERSION, renderVersion } from '../../../src/infrastructure/render/renderVersion.ts';

const pinned = (JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { dependencies: Record<string, string> }).dependencies.remotion;

test('the render version names the pinned Remotion and our own drawing version', () => {
  assert.equal(renderVersion(), `remotion ${pinned}; gizzy render ${RENDER_VERSION}`);
});
