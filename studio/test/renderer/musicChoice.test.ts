import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trackInUse, volumeShown, withFile, withTrack, withVolume } from '../../src/renderer/music/musicChoice.ts';

test('a track or an own file replaces the choice and keeps the volume set before', () => {
  assert.deepEqual(withTrack(undefined, 'big-bunny-pal'), { track: 'big-bunny-pal' });
  assert.deepEqual(withTrack({ file: 'music/tema.mp3', volume: 0.8 }, 'big-bunny-pal'), { track: 'big-bunny-pal', volume: 0.8 });
  assert.deepEqual(withFile(false, 'music/tema.mp3'), { file: 'music/tema.mp3' });
  assert.deepEqual(withFile({ track: 'a', volume: 1.2 }, 'music/tema.mp3'), { file: 'music/tema.mp3', volume: 1.2 });
});

test('the volume: 1 takes it out, a volume alone keeps the bed, no music has none', () => {
  assert.deepEqual(withVolume({ track: 'a' }, 1.25), { track: 'a', volume: 1.25 });
  assert.deepEqual(withVolume({ track: 'a', volume: 1.25 }, 1), { track: 'a' });
  assert.deepEqual(withVolume(undefined, 0.7), { volume: 0.7 });
  assert.equal(withVolume({ volume: 0.7 }, 1), undefined);
  assert.equal(withVolume(false, 0.7), false);
  assert.deepEqual([volumeShown(undefined), volumeShown({ volume: 0.7 }), volumeShown(false)], [1, 0.7, 1]);
});

test('the track in use: the chosen one, the default with no choice or a volume alone, none for false or an own file', () => {
  assert.equal(trackInUse({ track: 'a' }, 'b'), 'a');
  assert.equal(trackInUse(undefined, 'b'), 'b');
  assert.equal(trackInUse({ volume: 0.7 }, 'b'), 'b');
  assert.equal(trackInUse(false, 'b'), undefined);
  assert.equal(trackInUse({ file: 'music/tema.mp3' }, 'b'), undefined);
});
