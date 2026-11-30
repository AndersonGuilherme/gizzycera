import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIDEO_SCHEMAS } from '../../../src/main/ipc/videoSchemas.ts';
import { EPISODE_SCHEMAS } from '../../../src/main/ipc/episodeSchemas.ts';

test('the Video channels take a folder and an aspect, never a file path nor another field', () => {
  assert.equal(VIDEO_SCHEMAS['video.preview'].safeParse({ folder: '/p' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.preview'].safeParse({ folder: '/p', aspect: '4:3' }).success, false);
  assert.equal(VIDEO_SCHEMAS['video.copyCaptions'].safeParse({ folder: '/p', aspect: '9:16' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.copyCaptions'].safeParse({ folder: '/p', aspect: '9:16', file: '/etc/passwd' }).success, false);
  assert.equal(VIDEO_SCHEMAS['video.exportCaptions'].safeParse({ folder: '', aspect: '9:16' }).success, false);
  assert.equal(VIDEO_SCHEMAS['video.render'].safeParse({ folder: '/p', aspect: '16:9' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.status'].safeParse({}).success, true);
  assert.equal(VIDEO_SCHEMAS['video.cancel'].safeParse({ folder: '/p' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.cancel'].safeParse({}).success, false, 'a cancel names the folder it stops');
});

test('the audience is general, kids or left out (none); anything else is refused', () => {
  assert.equal(VIDEO_SCHEMAS['video.setAudience'].safeParse({ folder: '/p', audience: 'kids' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.setAudience'].safeParse({ folder: '/p' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.setAudience'].safeParse({ folder: '/p', audience: 'teens' }).success, false);
});

test('the cut pace is calm, lively, tv or left out (automatic: by audience); anything else is refused', () => {
  assert.equal(VIDEO_SCHEMAS['video.setPacing'].safeParse({ folder: '/p', pacing: 'tv' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.setPacing'].safeParse({ folder: '/p' }).success, true);
  assert.equal(VIDEO_SCHEMAS['video.setPacing'].safeParse({ folder: '/p', pacing: 'auto' }).success, false);
});

test('the music is false, a track or an own file with a volume of 0.5 to 1.5, or left out; nothing else', () => {
  const ok = (music: unknown) => VIDEO_SCHEMAS['video.setMusic'].safeParse(music === undefined ? { folder: '/p' } : { folder: '/p', music }).success;
  assert.deepEqual([ok(undefined), ok(false), ok({ track: 'lively-farmyard' }), ok({ file: 'music/song.mp3', volume: 1.5 }), ok({ volume: 0.5 })], [true, true, true, true, true]);
  assert.deepEqual([ok(true), ok({ track: '' }), ok({ volume: 2 }), ok({ volume: 0.4 }), ok({ track: 'a', loop: true })], [false, false, false, false, false]);
  assert.equal(VIDEO_SCHEMAS['music.catalog'].safeParse({ folder: '/p' }).success, true);
  assert.equal(VIDEO_SCHEMAS['music.importFile'].safeParse({ folder: '/p', path: '/home/ana/song.mp3' }).success, false, 'the window never names the file: the dialog in main does');
});

test('a render may name a cut of an episode (a part from 1, or the full episode); nothing else', () => {
  const ok = (cut: unknown) => VIDEO_SCHEMAS['video.render'].safeParse({ folder: '/p', aspect: '9:16', cut }).success;
  assert.deepEqual([ok({ part: 2 }), ok({ full: true })], [true, true]);
  assert.deepEqual([ok({ part: 0 }), ok({ part: 1.5 }), ok({ full: false }), ok({ part: 1, full: true }), ok('part-1')], [false, false, false, false, false]);
});

test('the episode channels take a folder, a part number and an episode for core to check (not too large)', () => {
  assert.equal(EPISODE_SCHEMAS['episode.read'].safeParse({ folder: '/p' }).success, true);
  assert.equal(EPISODE_SCHEMAS['episode.publish'].safeParse({ folder: '/p', part: 1 }).success, true);
  assert.equal(EPISODE_SCHEMAS['episode.publish'].safeParse({ folder: '/p', part: '1' }).success, false);
  assert.equal(EPISODE_SCHEMAS['episode.save'].safeParse({ folder: '/p', episode: { version: 1, parts: [] } }).success, true);
  const missing = EPISODE_SCHEMAS['episode.save'].safeParse({ folder: '/p' });
  assert.deepEqual([missing.success, missing.error?.issues[0]?.message], [false, 'Falta o episódio.'], 'an episode is required, said so');
  assert.equal(EPISODE_SCHEMAS['episode.save'].safeParse({ folder: '/p', episode: { text: 'x'.repeat(200_001) } }).success, false);
});

test('an episode that is no JSON (a cycle, a BigInt) is refused as invalid, never thrown out of the schema', () => {
  const cycle: Record<string, unknown> = { version: 1 };
  cycle.self = cycle;
  for (const episode of [cycle, { version: 1n }]) {
    const parsed = EPISODE_SCHEMAS['episode.save'].safeParse({ folder: '/p', episode });
    assert.deepEqual([parsed.success, parsed.error?.issues[0]?.message], [false, 'O episode.json não é válido.']);
  }
});
