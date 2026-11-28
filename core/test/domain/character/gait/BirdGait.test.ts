import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAIT_LIMITS, gaitStyleOf } from '../../../../src/domain/character/gait/Gait.ts';
import { BIRD_GAITS, BirdGait } from '../../../../src/domain/character/gait/BirdGait.ts';

const SAMPLES = Array.from({ length: 121 }, (_empty, index) => index / 40); // 3 s, every 25 ms

test('bird gaits stay at or under 2 Hz; flying flaps the wings, perching does not', () => {
  for (const [gait, { hertz }] of Object.entries(BIRD_GAITS)) assert.ok(hertz <= GAIT_LIMITS.hertz, gait);
  assert.ok(Math.max(...[0, 0.1, 0.2, 0.3].map((seconds) => Math.abs(BirdGait.at('fly', seconds).wing))) > 20);
  assert.ok([0, 0.3, 0.6].every((seconds) => Math.abs(BirdGait.at('idle', seconds).wing) < 2));
});

test('the gaits cycle at idle 0.4 Hz, hop 1.5 Hz and fly 1.8 Hz', () => {
  assert.deepEqual(BIRD_GAITS, { idle: { hertz: 0.4 }, hop: { hertz: 1.5 }, fly: { hertz: 1.8 } });
});

test('flying beats the wings ±40°, reaching 40°, with a body bob of ±6 that sinks as the wings rise', () => {
  const poses = SAMPLES.map((seconds) => BirdGait.at('fly', seconds));
  const wings = poses.map(({ wing }) => wing);
  assert.ok(Math.max(...wings.map(Math.abs)) <= 40 && Math.max(...wings) > 39.5 && Math.min(...wings) < -39.5);
  const bobs = poses.map(({ bodyY }) => bodyY);
  assert.ok(Math.max(...bobs.map(Math.abs)) <= 6 && Math.max(...bobs) > 5.9 && Math.min(...bobs) < -5.9);
  poses.forEach(({ wing, bodyY }) => assert.ok(Math.abs(bodyY - (6 * wing) / 40) < 1e-9, 'wings up, body down'));
});

test('perching pecks: the head tilts forward a little once a cycle and comes back, the wings stay folded', () => {
  const poses = SAMPLES.map((seconds) => BirdGait.at('idle', seconds));
  const tilts = poses.map(({ headTilt }) => headTilt);
  assert.ok(Math.min(...tilts) >= 0 && Math.max(...tilts) > 9 && Math.max(...tilts) <= 10, `${Math.max(...tilts)}`);
  assert.equal(BirdGait.at('idle', 0).headTilt, 0);
  assert.ok(poses.every(({ wing }) => wing === 0));
});

// A hop lifts the body 16 drawing units at most.
const BIRD_HIGHEST_LIFT = 16;
test('a hop rises at most the highest lift and lands at 0; the wings flick only a little', () => {
  const lifts = SAMPLES.map((seconds) => BirdGait.at('hop', seconds).bodyY);
  assert.ok(Math.min(...lifts) >= -BIRD_HIGHEST_LIFT && Math.min(...lifts) < -BIRD_HIGHEST_LIFT + 0.5);
  assert.equal(BirdGait.at('hop', 0).bodyY, 0);
  assert.ok(SAMPLES.every((seconds) => Math.abs(BirdGait.at('hop', seconds).wing) <= 10));
});

test('every gait repeats a cycle later', () => {
  const pairs = Object.entries(BIRD_GAITS).map(([gait, { hertz }]) => [gait, BirdGait.at(gait as 'idle', 0.37), BirdGait.at(gait as 'idle', 0.37 + 1 / hertz)] as const);
  const keys = ['wing', 'bodyY', 'headTilt', 'tail'] as const;
  pairs.forEach(([gait, now, later]) => keys.forEach((key) => assert.ok(Math.abs(now[key] - later[key]) < 1e-9, `${gait}.${key}`)));
});

test('each animal runs its cycle at its own seeded phase, the same for the same id', () => {
  const [pipo, lulu] = [gaitStyleOf('pipo', false), gaitStyleOf('lulu', false)];
  assert.deepEqual(gaitStyleOf('pipo', false), pipo, 'deterministic');
  assert.ok(pipo.phase >= 0 && pipo.phase < 1 && pipo.phase !== lulu.phase);
  assert.ok(Math.abs(BirdGait.at('fly', 0, { phase: 0.25, gentle: false }).wing - 40) < 1e-9, 'a quarter cycle ahead: wings up');
  assert.notEqual(BirdGait.at('fly', 1, pipo).wing, BirdGait.at('fly', 1, lulu).wing);
});

test('gentle flight beats half as wide, at 1.2 Hz (spec §7: no flapping crowds)', () => {
  const gentle = { phase: 0, gentle: true };
  const wings = SAMPLES.map((seconds) => BirdGait.at('fly', seconds, gentle).wing);
  assert.ok(Math.max(...wings.map(Math.abs)) <= 20 && Math.max(...wings) > 19.5);
  assert.ok(Math.abs(BirdGait.at('fly', 0.3, gentle).wing - BirdGait.at('fly', 0.3 + 1 / 1.2, gentle).wing) < 1e-9, 'one beat every 1/1.2 s');
  assert.ok(Math.abs(BirdGait.at('fly', 0.3, gentle).wing - BirdGait.at('fly', 0.3 + 1 / 1.8, gentle).wing) > 1, 'not at the standard rate');
  const bobs = SAMPLES.map((seconds) => BirdGait.at('fly', seconds, gentle).bodyY);
  assert.ok(Math.max(...bobs.map(Math.abs)) <= 3);
});
