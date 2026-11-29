import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicCues } from '../../../src/domain/music/MusicPlan.ts';

const resolve = (choice: { track?: string; file?: string }) => (choice.track === 'unknown' ? undefined : (choice.file ?? `${choice.track ?? 'default'}.ogg`));
const input = { speech: [], totalFrames: 300, fps: 30, resolve };

test('no changes and no audience: no cue', () => {
  assert.deepEqual(musicCues({ ...input, changes: [] }), []);
});

test('one change at 0 for 10 s, no speech', () => {
  const cues = musicCues({ ...input, changes: [{ frame: 0, choice: { track: 'a' } }] });
  assert.deepEqual(cues, [{ file: 'a.ogg', from: 0, duration: 300, keyframes: [[0, 0], [30, 0.16], [255, 0.16], [300, 0]] }]);
});

test('audience with no changes plays the default track at the audience volume', () => {
  const [cue] = musicCues({ ...input, changes: [], audience: 'kids' });
  assert.equal(cue?.file, 'default.ogg');
  assert.equal(cue?.keyframes[1]?.[1], 0.12);
});

test('volume multiplies the base and is clamped to 0.5-1.5', () => {
  const peak = (volume: number) => musicCues({ ...input, changes: [{ frame: 0, choice: { track: 'a', volume } }] })[0]!.keyframes[1]![1];
  assert.equal(peak(0.5), 0.08);
  assert.equal(peak(10), 0.24);
  assert.equal(peak(0.01), 0.08);
});

test('speech is shifted to the cue and ducks it', () => {
  const [cue] = musicCues({ ...input, speech: [{ from: 160, to: 220 }], changes: [{ frame: 100, choice: { track: 'a' } }] });
  assert.equal(cue?.from, 100);
  assert.ok(cue?.keyframes.some(([f, v]) => f === 60 && v === 0.05));
});

test('false at 150 ends the cue with a fade-out finishing at 150', () => {
  const cues = musicCues({ ...input, changes: [{ frame: 0, choice: { track: 'a' } }, { frame: 150, choice: false }] });
  assert.equal(cues.length, 1);
  assert.equal(cues[0]!.duration, 150);
  assert.deepEqual(cues[0]!.keyframes.slice(-2), [[105, 0.16], [150, 0]]);
});

test('a track change fades the first cue out by 150 and fades the second in from 150', () => {
  const cues = musicCues({ ...input, changes: [{ frame: 0, choice: { track: 'a' } }, { frame: 150, choice: { track: 'b' } }] });
  assert.deepEqual(cues.map((c) => [c.file, c.from, c.duration]), [['a.ogg', 0, 150], ['b.ogg', 150, 150]]);
  assert.deepEqual(cues[0]!.keyframes.at(-1), [150, 0]);
  assert.deepEqual(cues[1]!.keyframes.slice(0, 2), [[0, 0], [30, 0.16]]);
});

test('an unresolved choice makes no cue', () => {
  assert.deepEqual(musicCues({ ...input, changes: [{ frame: 0, choice: { track: 'unknown' } }] }), []);
});
