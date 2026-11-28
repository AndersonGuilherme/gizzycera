import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAIT_LIMITS, gaitStyleOf } from '../../../../src/domain/character/gait/Gait.ts';
import { SWIM_GAITS, SwimGait } from '../../../../src/domain/character/gait/SwimGait.ts';

const SAMPLES = Array.from({ length: 121 }, (_empty, index) => index / 40); // 3 s, every 25 ms
const range = (values: readonly number[]) => Math.max(...values) - Math.min(...values);

test('the swim gait stays at or under 2 Hz and the tail moves', () => {
  for (const [gait, { hertz }] of Object.entries(SWIM_GAITS)) assert.ok(hertz <= GAIT_LIMITS.hertz, gait);
  assert.deepEqual(SWIM_GAITS, { swim: { hertz: 0.9 } });
  assert.ok(range(SAMPLES.map((seconds) => SwimGait.at('swim', seconds).tail)) > 20, 'the tail sways');
});

test('swimming sways the tail ±15° and undulates the body ±4, the fin paddling with them', () => {
  const poses = SAMPLES.map((seconds) => SwimGait.at('swim', seconds));
  const tails = poses.map(({ tail }) => tail);
  assert.ok(Math.max(...tails.map(Math.abs)) <= 15 && Math.max(...tails) > 14.9 && Math.min(...tails) < -14.9);
  const bobs = poses.map(({ bodyY }) => bodyY);
  assert.ok(Math.max(...bobs.map(Math.abs)) <= 4 && Math.max(...bobs) > 3.9 && Math.min(...bobs) < -3.9);
  assert.ok(range(poses.map(({ fin }) => fin)) > 10, 'the fin paddles');
  assert.equal(SwimGait.at('swim', 0).tail, 0);
});

test('the swim repeats a cycle later', () => {
  const [now, later] = [SwimGait.at('swim', 0.37), SwimGait.at('swim', 0.37 + 1 / 0.9)];
  for (const key of ['tail', 'bodyY', 'fin'] as const) assert.ok(Math.abs(now[key] - later[key]) < 1e-9, key);
});

test('each fish swims at its own seeded phase', () => {
  const [nemi, lulu] = [gaitStyleOf('nemi', false), gaitStyleOf('lulu', false)];
  assert.ok(Math.abs(SwimGait.at('swim', 0, { phase: 0.25, gentle: false }).tail - 15) < 1e-9, 'a quarter cycle ahead: tail out');
  assert.notEqual(SwimGait.at('swim', 1, nemi).tail, SwimGait.at('swim', 1, lulu).tail);
});

test('a gentle swim sways half as wide and slower, at 0.6 Hz', () => {
  const gentle = { phase: 0, gentle: true };
  const poses = SAMPLES.map((seconds) => SwimGait.at('swim', seconds, gentle));
  assert.ok(Math.max(...poses.map(({ tail }) => Math.abs(tail))) <= 7.5 && Math.max(...poses.map(({ tail }) => tail)) > 7.4);
  assert.ok(Math.max(...poses.map(({ bodyY }) => Math.abs(bodyY))) <= 2);
  assert.ok(Math.abs(SwimGait.at('swim', 0.3, gentle).tail - SwimGait.at('swim', 0.3 + 1 / 0.6, gentle).tail) < 1e-9, 'one sway every 1/0.6 s');
  assert.ok(Math.abs(SwimGait.at('swim', 0.3, gentle).tail - SwimGait.at('swim', 0.3 + 1 / 0.9, gentle).tail) > 1, 'not at the standard rate');
});
