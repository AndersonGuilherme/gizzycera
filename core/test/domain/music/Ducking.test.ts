import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duckedKeyframes } from '../../../src/domain/music/Ducking.ts';

const BASE = 0.16;
const at = (kf: [number, number][], frame: number) => kf.find(([f]) => f === frame)?.[1];

test('no speech: fade in over 1 s, hold, fade out over 1.5 s', () => {
  assert.deepEqual(duckedKeyframes({ frames: 300, base: BASE }, [], 30), [[0, 0], [30, BASE], [255, BASE], [300, 0]]);
});

test('speech 60-120 ducks to 0.05 by frame 60 and is back at base 18 frames after 120', () => {
  const kf = duckedKeyframes({ frames: 300, base: BASE }, [{ from: 60, to: 120 }], 30);
  assert.equal(at(kf, 52), BASE);
  assert.equal(at(kf, 60), 0.05);
  assert.equal(at(kf, 120), 0.05);
  assert.equal(at(kf, 138), BASE);
});

test('spans closer than down+up become one continuous duck', () => {
  const kf = duckedKeyframes({ frames: 300, base: BASE }, [{ from: 60, to: 120 }, { from: 125, to: 200 }], 30);
  assert.equal(at(kf, 60), 0.05);
  assert.equal(at(kf, 200), 0.05);
  assert.equal(at(kf, 120), undefined);
  assert.equal(at(kf, 125), undefined);
  assert.equal(at(kf, 218), BASE);
});

test('a 2 s span shrinks the fades: volumes stay in [0, base], up then down, frames strictly increasing', () => {
  const kf = duckedKeyframes({ frames: 60, base: BASE }, [], 30);
  const volumes = kf.map(([, v]) => v);
  const peak = volumes.indexOf(Math.max(...volumes));
  assert.ok(volumes.every((v) => v >= 0 && v <= BASE));
  assert.deepEqual(volumes.slice(0, peak + 1), [...volumes.slice(0, peak + 1)].sort((a, b) => a - b));
  assert.deepEqual(volumes.slice(peak), [...volumes.slice(peak)].sort((a, b) => b - a));
  assert.ok(kf.every(([f], i) => i === 0 || f > kf[i - 1]![0]));
  assert.deepEqual([kf[0], kf[kf.length - 1]], [[0, 0], [60, 0]]);
});

test('speech at the very start is clipped to the span and frames stay strictly increasing', () => {
  const kf = duckedKeyframes({ frames: 300, base: BASE }, [{ from: 0, to: 40 }], 30);
  assert.ok(kf.every(([f], i) => i === 0 || f > kf[i - 1]![0]));
  assert.equal(kf[0]![0], 0);
  assert.equal(kf[kf.length - 1]![0], 300);
});
