import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicVolumeAt } from '../../../src/presentation/remotion/musicVolume.ts';

const keyframes: [number, number][] = [[0, 0], [30, 0.12], [100, 0.12], [108, 0.05], [140, 0]];

test('the music volume follows its keyframes, in a straight line between two of them', () => {
  assert.equal(musicVolumeAt(keyframes, 0), 0);
  assert.equal(musicVolumeAt(keyframes, 15), 0.06);
  assert.equal(musicVolumeAt(keyframes, 60), 0.12);
  assert.equal(musicVolumeAt(keyframes, 108), 0.05);
});
test('before the first keyframe and after the last one the volume stays at their value', () => {
  assert.equal(musicVolumeAt(keyframes, -5), 0);
  assert.equal(musicVolumeAt(keyframes, 400), 0);
  assert.equal(musicVolumeAt([[0, 0.1], [10, 0.2]], 50), 0.2);
});
test('a cue with a single keyframe keeps its volume; one without keyframes is silent', () => {
  assert.equal(musicVolumeAt([[0, 0.16]], 40), 0.16);
  assert.equal(musicVolumeAt([], 40), 0);
});
