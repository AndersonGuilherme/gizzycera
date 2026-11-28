import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAIT_LIMITS, cyclePhase } from '../../../../src/domain/character/gait/Gait.ts';
import { QUADRUPED_GAITS, QUADRUPED_HIGHEST_LIFT, QuadrupedGait } from '../../../../src/domain/character/gait/QuadrupedGait.ts';

const SAMPLES = Array.from({ length: 121 }, (_empty, index) => index / 40); // 3 s, every 25 ms

test('the cycle phase runs from 0 to 1 and starts over at each cycle', () => {
  assert.equal(cyclePhase(0, 2), 0);
  assert.equal(cyclePhase(0.25, 2), 0.5);
  assert.equal(cyclePhase(0.5, 2), 0);
  assert.ok(Math.abs(cyclePhase(1.3, 1) - 0.3) < 1e-9);
  assert.ok(SAMPLES.every((seconds) => cyclePhase(seconds, 1.6) >= 0 && cyclePhase(seconds, 1.6) < 1));
});

test('every gait cycles at 2 Hz or less', () => {
  for (const [gait, { hertz }] of Object.entries(QUADRUPED_GAITS)) assert.ok(hertz <= GAIT_LIMITS.hertz, gait);
  assert.deepEqual(QUADRUPED_GAITS, { idle: { hertz: 0.5 }, walk: { hertz: 1.6 }, hop: { hertz: 1.2 } });
});

test('standing still keeps the legs still; walking swings near and far legs against each other', () => {
  const idle = [0, 0.3, 0.7].map((seconds) => QuadrupedGait.at('idle', seconds).legs);
  assert.ok(idle.every((legs) => legs.every((angle) => angle === 0)));
  const walk = QuadrupedGait.at('walk', 0.15);
  assert.ok(Math.sign(walk.legs[0]) === -Math.sign(walk.legs[1]) && Math.abs(walk.legs[0]) <= 18);
});

test('the walk swings every leg at ±18° at most, reaching 18°, the front and back pairs crossed, with a body bob of 3 units', () => {
  const poses = SAMPLES.map((seconds) => QuadrupedGait.at('walk', seconds));
  const largest = Math.max(...poses.flatMap(({ legs }) => legs.map(Math.abs)));
  assert.ok(largest <= 18 && largest > 17.5, `largest swing ${largest}`);
  for (const { legs: [frontNear, frontFar, backNear, backFar] } of poses) {
    assert.ok(Math.abs(frontNear + frontFar) < 1e-9 && Math.abs(backNear + backFar) < 1e-9, 'near and far in opposite phases');
    assert.ok(Math.abs(frontNear - backFar) < 1e-9, 'front-near steps with back-far');
  }
  const bob = poses.map(({ bodyY }) => bodyY);
  assert.ok(Math.max(...bob) <= 3 && Math.max(...bob) > 2.9 && Math.min(...bob) >= 0, `bob ${Math.min(...bob)}..${Math.max(...bob)}`);
});

test('the walk bob keeps the feet on the ground: the body drops as a swung leg (58 units long) rises', () => {
  const leg = 58;
  for (const seconds of SAMPLES) {
    const { legs, bodyY } = QuadrupedGait.at('walk', seconds);
    const rise = leg * (1 - Math.cos((legs[0] * Math.PI) / 180));
    assert.ok(Math.abs(bodyY - rise) < 0.2, `at ${seconds}s the body drops ${bodyY}, the swung foot rises ${rise}`);
  }
});

test('the idle sways the tail ±8° at 0.5 Hz and breathes, the legs still', () => {
  const tails = SAMPLES.map((seconds) => QuadrupedGait.at('idle', seconds).tail);
  assert.ok(Math.max(...tails.map(Math.abs)) <= 8 && Math.max(...tails) > 7.9 && Math.min(...tails) < -7.9);
  assert.ok(Math.abs(QuadrupedGait.at('idle', 0.3).tail - QuadrupedGait.at('idle', 2.3).tail) < 1e-9, 'one sway every 2 s');
  const breath = SAMPLES.map((seconds) => QuadrupedGait.at('idle', seconds).bodyY);
  assert.ok(Math.max(...breath) - Math.min(...breath) > 0.5, 'the body rises and falls a little');
  assert.ok(Math.max(...breath.map(Math.abs)) <= 2, 'only breathing, not a bob');
});

test('a hop lifts the body off the ground', () => assert.ok(Math.min(...[0.1, 0.2, 0.3, 0.4].map((seconds) => QuadrupedGait.at('hop', seconds).bodyY)) < -10));

test('a hop rises 18 units at most, lands back on the ground and tucks the legs while in the air', () => {
  const poses = SAMPLES.map((seconds) => QuadrupedGait.at('hop', seconds));
  assert.ok(Math.min(...poses.map(({ bodyY }) => bodyY)) >= -18);
  assert.equal(QUADRUPED_HIGHEST_LIFT, 18, 'the highest a gait lifts the body (the stance reach counts it)');
  assert.equal(QuadrupedGait.at('hop', 0).bodyY, 0);
  const top = QuadrupedGait.at('hop', 0.5 / QUADRUPED_GAITS.hop.hertz);
  const [frontNear, frontFar, backNear, backFar] = top.legs;
  assert.ok(frontNear > 0 && frontFar > 0 && backNear < 0 && backFar < 0, 'front legs fold back, back legs fold forward');
  assert.ok(QuadrupedGait.at('hop', 0).legs.every((angle) => angle === 0), 'standing at take-off');
});

test('every gait repeats a cycle later', () => {
  for (const gait of ['idle', 'walk', 'hop'] as const) {
    const { hertz } = QUADRUPED_GAITS[gait];
    const [now, later] = [QuadrupedGait.at(gait, 0.37), QuadrupedGait.at(gait, 0.37 + 1 / hertz)];
    now.legs.forEach((angle, index) => assert.ok(Math.abs(angle - later.legs[index]!) < 1e-6, `${gait} leg ${index}`));
  }
});

test('a gentle walk swings half as far (9°), the feet still on the ground', () => {
  const gentle = { phase: 0, gentle: true };
  const poses = SAMPLES.map((seconds) => QuadrupedGait.at('walk', seconds, gentle));
  const largest = Math.max(...poses.flatMap(({ legs }) => legs.map(Math.abs)));
  assert.ok(largest <= 9 && largest > 8.7, `largest swing ${largest}`);
  poses.forEach(({ legs, bodyY }) => assert.ok(Math.abs(bodyY - 58 * (1 - Math.cos((legs[0] * Math.PI) / 180))) < 0.2));
});

test('a seeded phase shifts the walk: two animals do not step in lockstep', () => {
  const at = (phase: number) => QuadrupedGait.at('walk', 0.4, { phase, gentle: false }).legs[0];
  assert.notEqual(at(0), at(0.3));
  assert.ok(Math.abs(at(0.25) - QuadrupedGait.at('walk', 0.4 + 0.25 / QUADRUPED_GAITS.walk.hertz).legs[0]) < 1e-9);
});
