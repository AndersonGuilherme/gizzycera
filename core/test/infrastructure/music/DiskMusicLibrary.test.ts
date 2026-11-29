import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

test('tracksFor lists only the tracks that suit that audience', () => {
  const folder = mkdtempSync(join(tmpdir(), 'gizzy-music-'));
  const manifest = JSON.parse(readFileSync(join(FIXTURE, 'manifest.json'), 'utf8'));
  manifest.tracks.push({ ...manifest.tracks[0], id: 'grim', audiences: ['general'], defaultFor: undefined });
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest));
  const library = new DiskMusicLibrary(folder);
  rmSync(folder, { recursive: true });
  assert.deepEqual(library.tracksFor('kids').map((track) => track.id), ['quiet']);
  assert.deepEqual(library.tracksFor('general').map((track) => track.id), ['quiet', 'grim']);
});
