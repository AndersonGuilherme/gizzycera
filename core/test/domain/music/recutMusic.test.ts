import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duckedKeyframes } from '../../../src/domain/music/Ducking.ts';
import type { MusicCueJson } from '../../../src/domain/music/MusicPlan.ts';
import { recutMusic } from '../../../src/domain/music/recutMusic.ts';

const cue = (file: string, [from, duration]: readonly [number, number], base = 0.16): MusicCueJson =>
  ({ file, from, duration, keyframes: duckedKeyframes({ frames: duration, base }, [{ from: 40, to: 90 }], 30) });

test('no music in, no music out', () => {
  assert.equal(recutMusic(undefined, { from: 0, to: 100, end: 130 }, []), undefined);
});

test('the cue over the part restarts at the cut start and runs to its end (the outro tail included), ducked under the local speech', () => {
  const speech = [{ from: 10, to: 60 }, { from: 100, to: 160 }];
  const [only, ...rest] = recutMusic([cue('a.ogg', [0, 600])], { from: 180, to: 360, end: 270 }, speech)!;
  assert.deepEqual(rest, []);
  assert.deepEqual(only, { file: 'a.ogg', from: 0, duration: 270, keyframes: duckedKeyframes({ frames: 270, base: 0.16 }, speech, 30) });
});

test('the base level is the loudest keyframe of the cue', () => {
  const [only] = recutMusic([cue('a.ogg', [0, 600], 0.24)], { from: 180, to: 360, end: 270 }, [])!;
  assert.deepEqual(only!.keyframes, duckedKeyframes({ frames: 270, base: 0.24 }, [], 30));
});

test('a change inside the part gives two cues, each with its own fades and its own speech', () => {
  const cues = [cue('a.ogg', [0, 200]), cue('b.ogg', [200, 400]), cue('c.ogg', [600, 100])];
  const speech = [{ from: 0, to: 15 }, { from: 30, to: 80 }];
  const [first, second, ...rest] = recutMusic(cues, { from: 180, to: 360, end: 270 }, speech)!;
  assert.deepEqual(rest, []);
  assert.deepEqual(first, { file: 'a.ogg', from: 0, duration: 20, keyframes: duckedKeyframes({ frames: 20, base: 0.16 }, [{ from: 0, to: 15 }], 30) });
  assert.deepEqual(second, { file: 'b.ogg', from: 20, duration: 250, keyframes: duckedKeyframes({ frames: 250, base: 0.16 }, [{ from: -20, to: -5 }, { from: 10, to: 60 }].filter(({ to }) => to > 0), 30) });
});

test('a bed that stops inside the part stops there in the cut too', () => {
  const [only] = recutMusic([cue('a.ogg', [0, 250])], { from: 180, to: 360, end: 270 }, [])!;
  assert.equal(only!.duration, 70);
});

test('no cue over the part gives no cues', () => {
  assert.deepEqual(recutMusic([cue('a.ogg', [0, 100]), cue('b.ogg', [400, 100])], { from: 180, to: 360, end: 270 }, []), []);
});
