import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { GizzyVideoCore } from '../../../../src/main/adapters/video/GizzyVideoCore.ts';

test('the preview may play core\'s sounds, fonts and the music pack tracks', async () => {
  const folders = await new GizzyVideoCore().servedFolders();
  assert.deepEqual(folders.map((folder) => folder.split(/[/\\]/).slice(-2).join('/')), ['public/sounds', 'public/fonts', 'library/music']);
  assert.ok(existsSync(join(folders[2]!, 'big-bunny-pal.ogg')));
});
