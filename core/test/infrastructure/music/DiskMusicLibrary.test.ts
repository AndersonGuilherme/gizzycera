import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { DiskMusicLibrary } from '../../../src/infrastructure/music/DiskMusicLibrary.ts';

const FIXTURE = fileURLToPath(new URL('../../fixtures/music/', import.meta.url));

test('loads the manifest and finds a track by id', () => {
  const library = new DiskMusicLibrary(FIXTURE);
  assert.equal(library.tracks().length, 1);
  assert.equal(library.track('quiet')?.names.en, 'Quiet');
  assert.equal(library.track('x'), undefined);
});

test('defaultFor returns the track made the default of that audience', () => {
  const library = new DiskMusicLibrary(FIXTURE);
  assert.equal(library.defaultFor('kids')?.id, 'quiet');
  assert.equal(library.defaultFor('general'), undefined);
});

test('pathOf points at the audio file beside the manifest', () => {
  const library = new DiskMusicLibrary(FIXTURE);
  assert.equal(library.pathOf(library.track('quiet')!), `${FIXTURE}silence.ogg`);
});
