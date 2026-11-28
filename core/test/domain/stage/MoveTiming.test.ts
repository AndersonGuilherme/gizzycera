import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoveTiming, type Travel } from '../../../src/domain/stage/MoveTiming.ts';

const travel = (distance: number, extra: Partial<Travel> = {}): Travel => ({ distance, easing: 'smooth', kind: 'travel', mode: 'standard', ...extra });

test('a travel never goes faster than 0.6 frame widths per second', () => {
  assert.equal(MoveTiming.minimumSeconds(travel(0.6)), 1.5);
  assert.ok(Math.abs(MoveTiming.minimumSeconds(travel(0.6, { easing: 'soft' })) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(MoveTiming.peakSpeed(travel(0.6), 1.5) - 0.6) < 1e-9);
});

test('gentle motion halves the speed', () => assert.equal(MoveTiming.minimumSeconds(travel(0.6, { mode: 'gentle' })), 3));

test('a duration asked too short is raised to the minimum; without one the move takes a comfortable 1.25 × the minimum', () => {
  assert.equal(MoveTiming.secondsFor(travel(0.6), 0.5), 1.5);
  assert.equal(MoveTiming.secondsFor(travel(0.6), 4), 4);
  assert.equal(MoveTiming.secondsFor(travel(0.6)), 1.875);
});

test('a throw may peak at 1.0 but spends at most 0.4 s above 0.6', () => {
  for (const distance of [0.1, 0.3, 0.5, 0.8, 1.2]) {
    const thrown = travel(distance, { kind: 'throw' });
    const seconds = MoveTiming.minimumSeconds(thrown);
    assert.ok(MoveTiming.peakSpeed(thrown, seconds) <= 1.0 + 1e-9, `peak at ${distance}`);
    assert.ok(MoveTiming.fastSeconds(thrown, seconds) <= 0.4 + 1e-9, `fast at ${distance}`);
    assert.ok(seconds <= MoveTiming.minimumSeconds(travel(distance)) + 1e-9, `never slower than a travel at ${distance}`);
  }
  assert.ok(Math.abs(MoveTiming.minimumSeconds(travel(0.3, { kind: 'throw' })) - 0.45) < 1e-9);
});

test('the eased progress starts and ends still', () => {
  assert.equal(MoveTiming.progressAt('smooth', 0), 0);
  assert.equal(MoveTiming.progressAt('smooth', 1), 1);
  assert.equal(MoveTiming.progressAt('soft', 0.5), 0.5);
});

test('a gentle throw halves both speed caps', () => {
  for (const easing of ['smooth', 'soft'] as const) {
    const thrown = travel(0.5, { kind: 'throw', mode: 'gentle', easing });
    const seconds = MoveTiming.minimumSeconds(thrown);
    assert.ok(MoveTiming.peakSpeed(thrown, seconds) <= 0.5 + 1e-9, `peak ${easing}`);
    assert.ok(MoveTiming.fastSeconds(thrown, seconds) <= 0.4 + 1e-9, `fast ${easing}`);
  }
});

test('the time above the cap matches a sampled move', () => {
  const steps = 20000;
  for (const easing of ['smooth', 'soft'] as const) {
    const speeds = Array.from({ length: steps }, (_v, i) => ((MoveTiming.progressAt(easing, (i + 1) / steps) - MoveTiming.progressAt(easing, i / steps)) * 0.6) * steps);
    const above = speeds.filter((speed) => speed > 0.6).length / steps;
    assert.ok(Math.abs(MoveTiming.fastSeconds(travel(0.6, { easing }), 1) - above) < 1e-3, easing);
  }
});

test('progress is clamped to the move', () => {
  assert.equal(MoveTiming.progressAt('soft', -1), 0);
  assert.equal(MoveTiming.progressAt('soft', 2), 1);
});
