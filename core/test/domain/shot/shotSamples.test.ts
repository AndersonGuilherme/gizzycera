import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box } from '../../../src/domain/layout/Box.ts';
import { fastestMotion, insertMoment, motionCap, motionSpots, samplesOf, withElementAt } from '../../../src/domain/shot/shotSamples.ts';

const span = { from: 100, to: 400 };

test('a shot other than an insert is framed on its first frame, every multiple of 6 inside it, and its last', () => {
  assert.deepEqual(samplesOf({ from: 100, to: 120 }), [100, 102, 108, 114, 119]);
  assert.deepEqual(samplesOf({ from: 96, to: 103 }), [96, 102]);
  assert.equal(samplesOf(span).length, 52);
});

test('an insert looks at one moment: where its element lands at the end of its move in the shot', () => {
  const moves = [{ who: 'kite', start: 0, frames: 20 }, { who: 'flower', start: 90, frames: 30 }, { who: 'flower', start: 300, frames: 20 }];
  assert.equal(insertMoment('flower', span, moves), 120);
  assert.deepEqual(samplesOf({ from: 100, to: 120 }), [100, 102, 108, 114, 119], 'its faces are sampled all along');
});

test('an insert whose element moves past the shot end looks at its last frame; one without a move, at its first', () => {
  assert.equal(insertMoment('flower', span, [{ who: 'flower', start: 380, frames: 60 }]), 399);
  assert.equal(insertMoment('flower', span, [{ who: 'flower', start: 0, frames: 60 }]), 100);
});

test('an insert frames its element at the moment, and every other box (faces) all along', () => {
  const box = (y: number) => Box.of('b', { x: 0, y, width: 10, height: 10 });
  const along = { figures: [], elements: [{ id: 'flower', box: box(0) }, { id: 'cat', box: box(0), head: box(0) }, { id: 'flower', box: box(50) }] };
  const moment = { figures: [], elements: [{ id: 'flower', box: box(99) }, { id: 'cat', box: box(99), head: box(99) }] };
  const seen = withElementAt(along, moment, 'flower');
  assert.deepEqual(seen.elements.map(({ id, box: one }) => `${id}@${one.y}`), ['cat@0', 'flower@99']);
});

test('an insert on an animal frames its body at the moment, and keeps its face as a face all along', () => {
  const box = (y: number) => Box.of('b', { x: 0, y, width: 10, height: 10 });
  const along = { figures: [], elements: [{ id: 'cat', box: box(0), head: box(0) }, { id: 'cat', box: box(50), head: box(50) }] };
  const moment = { figures: [], elements: [{ id: 'cat', box: box(99), head: box(99) }] };
  const seen = withElementAt(along, moment, 'cat');
  assert.deepEqual(seen.elements.filter(({ id }) => id === 'cat').map(({ box: one }) => one.y), [99], 'the subject box only at the moment');
  assert.deepEqual(seen.elements.flatMap(({ head }) => (head ? [head.y] : [])).sort((a, b) => a - b), [0, 50, 99], 'its face at every sample');
});

test('what moves in a shot: each character by its feet, each prop or animal by its box centre', () => {
  const ball = { id: 'ball', box: Box.of('ball', { x: 100, y: 200, width: 20, height: 40 }) };
  const spots = motionSpots(new Map([['a', { x: 5, y: 6 }]]), [ball]);
  assert.deepEqual([...spots], [['a', { x: 5, y: 6 }], ['ball', { x: 110, y: 220 }]]);
});

test('the fastest motion over the samples is in stage px per frame; a still stage has none', () => {
  const feet = (frame: number) => new Map([['a', { x: 100, y: 500 }], ['b', { x: 300 + (frame >= 110 ? 10 * (frame - 110) : 0), y: 500 }]]);
  assert.equal(fastestMotion(feet, [100, 106, 112, 118]), 10);
  assert.equal(fastestMotion(() => new Map([['a', { x: 1, y: 2 }]]), [100, 106]), 0);
});

test('W5: a shot zooms at most so the fastest motion crosses 55 screen px a frame', () => {
  assert.equal(motionCap(22), 2.5);
  assert.equal(motionCap(0), Infinity);
});
