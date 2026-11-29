import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DiskMusicLibrary } from '../../src/infrastructure/music/DiskMusicLibrary.ts';
import { AUDIENCES } from '../../src/domain/project/Audience.ts';
import { MOODS } from '../../src/domain/music/MusicTrack.ts';

const library = new DiskMusicLibrary(fileURLToPath(new URL('../../library/music/', import.meta.url)));
const tracks = library.tracks();

test('the music pack holds 16 to 20 tracks within 25 MB', () => {
  assert.ok(tracks.length >= 16 && tracks.length <= 20, `${tracks.length} tracks`);
  const bytes = tracks.reduce((sum, track) => sum + statSync(library.pathOf(track)).size, 0);
  assert.ok(bytes <= 25 * 1024 * 1024, `${bytes} bytes`);
});

test('every mood is covered by at least one track', () => {
  const missing = MOODS.filter((mood) => !tracks.some((track) => track.moods.includes(mood)));
  assert.deepEqual(missing, []);
});

test('kids-suitable tracks cover every mood except tense', () => {
  const kids = library.tracksFor('kids');
  const missing = MOODS.filter((mood) => mood !== 'tense' && !kids.some((track) => track.moods.includes(mood)));
  assert.deepEqual(missing, []);
});

test('each audience has exactly one default track, and it suits that audience', () => {
  for (const audience of AUDIENCES) {
    const defaults = tracks.filter((track) => track.defaultFor?.includes(audience));
    assert.equal(defaults.length, 1, `${audience}: ${defaults.length} defaults`);
    assert.ok(defaults[0]!.audiences.includes(audience), `${defaults[0]!.id} does not suit ${audience}`);
  }
});

test('track ids are unique', () => {
  assert.equal(new Set(tracks.map((track) => track.id)).size, tracks.length);
});
