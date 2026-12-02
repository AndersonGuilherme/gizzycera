import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileMarker } from '../../../src/main/adapters/FileMarker.ts';

test('a marker is not done until marked, and stays done for a new marker on the same file (a restart)', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-marker-'));
  try {
    const file = join(folder, 'userData', 'keys-adopted');
    assert.equal(await new FileMarker(file).done(), false);
    await new FileMarker(file).mark();
    assert.equal(await new FileMarker(file).done(), true);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
