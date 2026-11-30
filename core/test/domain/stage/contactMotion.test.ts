import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overlayAt, reachBlend, REACH_SECONDS } from '../../../src/domain/stage/contactMotion.ts';
import type { ContactWindow } from '../../../src/domain/stage/contactWindows.ts';

// Spec §2/§3 and W5: the reach eases in and out over 0.4 s, and the overlays stay small and at most 2 Hz.
const WINDOW: ContactWindow = { kind: 'tickle', actor: 'nina', target: 'fofo', anchor: 'nose', arm: 'right', start: 0, reached: 30, end: 90 };
const EASE = REACH_SECONDS * 30;
const samples = (until: number, step = 0.001) => Array.from({ length: Math.round(until / step) + 1 }, (_empty, index) => index * step);
const maxima = (values: readonly number[]) => values.filter((value, index) => index > 0 && index < values.length - 1 && value > values[index - 1]! && value >= values[index + 1]!);

test('the reach is 0 at the event, 1 from its arrival to the line\'s end, and 0 again 0.4 s later, with no jump', () => {
  assert.equal(EASE, 12);
  assert.equal(reachBlend(WINDOW, WINDOW.start), 0);
  for (const frame of [30, 45, 60, 90]) assert.equal(reachBlend(WINDOW, frame), 1, `frame ${frame}`);
  assert.equal(reachBlend(WINDOW, WINDOW.end + EASE), 0);
  assert.equal(reachBlend(WINDOW, WINDOW.end + EASE + 20), 0);
  const blends = Array.from({ length: 130 }, (_empty, frame) => reachBlend(WINDOW, frame));
  const steps = blends.slice(1).map((blend, frame) => Math.abs(blend - blends[frame]!));
  assert.ok(Math.max(...steps) <= 0.1, `largest step ${Math.max(...steps)}`);
  assert.ok(blends.every((blend) => blend >= 0 && blend <= 1));
});

test('a tickle swings the hand\'s target ±4° at 2 Hz (a 15-frame period)', () => {
  const swings = samples(2).map((seconds) => overlayAt('tickle', seconds).swing);
  assert.ok(Math.abs(Math.max(...swings) - 4) <= 0.01, `peak ${Math.max(...swings)}`);
  assert.ok(Math.abs(Math.min(...swings) + 4) <= 0.01, `trough ${Math.min(...swings)}`);
  for (const frame of [0, 3, 7, 11, 20]) {
    const [now, later] = [overlayAt('tickle', frame / 30).swing, overlayAt('tickle', (frame + 15) / 30).swing];
    assert.ok(Math.abs(now - later) < 1e-9, `frame ${frame}: ${now} vs ${later}`);
  }
  assert.equal(overlayAt('tickle', 0).swing, 0);
  assert.deepEqual([overlayAt('tickle', 0.3).extend, overlayAt('tickle', 0.3).lift], [0, 0]);
});

test('a poke extends the arm 6% once, inside 0.25 s, and then rests', () => {
  assert.equal(overlayAt('poke', 0).extend, 0);
  const inside = samples(0.25).map((seconds) => overlayAt('poke', seconds).extend);
  assert.ok(Math.abs(Math.max(...inside) - 0.06) <= 1e-4, `peak ${Math.max(...inside)}`);
  for (const seconds of [0.26, 0.4, 1, 3]) assert.equal(overlayAt('poke', seconds).extend, 0, `${seconds} s`);
  assert.equal(overlayAt('poke', 0.1).swing, 0);
});

test('a pat taps 3 times over 2 s at 1.5 Hz, 4% of the head size high, then rests', () => {
  const lifts = samples(2).map((seconds) => overlayAt('pat', seconds).lift);
  assert.equal(maxima(lifts).length, 3);
  assert.ok(Math.abs(Math.max(...lifts) - 0.04) <= 1e-6, `peak ${Math.max(...lifts)}`);
  assert.equal(overlayAt('pat', 0).lift, 0);
  for (const seconds of [2.2, 3, 10]) assert.equal(overlayAt('pat', seconds).lift, 0, `${seconds} s`);
  const peaks = samples(2).filter((seconds, index) => maxima(lifts).includes(lifts[index]!) && seconds > 0);
  assert.ok(Math.abs(peaks[1]! - peaks[0]! - 1 / 1.5) < 0.01, `period ${peaks[1]! - peaks[0]!}`);
});

test('before the hand arrives nothing moves on top of the reach', () => {
  for (const kind of ['tickle', 'poke', 'pat', 'touch'] as const) assert.deepEqual(overlayAt(kind, -0.2), { swing: 0, extend: 0, lift: 0 });
  assert.deepEqual(overlayAt('touch', 0.7), { swing: 0, extend: 0, lift: 0 });
});
