import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motionOf } from '../../../src/presentation/rigs/animals/animalLook.ts';
import { quadrupedPoseAt, highestLift } from '../../../src/presentation/rigs/quadruped/quadrupedPoses.ts';

test('a cast-member animal moved by the stage (moving, no gait given) travels with its design gait', () => {
  assert.equal(motionOf({ moving: true }, 'walk'), 'walk');
  assert.equal(motionOf({ moving: true }, 'hop'), 'hop');
  assert.equal(motionOf({ moving: false }, 'walk'), undefined, 'standing');
  assert.equal(motionOf({}, 'walk'), undefined);
  assert.equal(motionOf({ moving: true, gait: 'hop' }, 'walk'), 'hop', 'a gait the scene asks for wins');
  assert.equal(motionOf({ moving: false, gait: 'walk' }, 'hop'), 'walk', 'walking on the spot when told to');
  const walking = quadrupedPoseAt('neutral', motionOf({ moving: true }, 'walk'), { seconds: 0.15 });
  assert.ok(Math.abs(walking.legs[0]) > 10, `the legs swing (${walking.legs[0]})`);
});

test('standing keeps the pose legs (a lifted paw); walking takes the gait legs', () => {
  assert.ok(quadrupedPoseAt('wave', undefined, { seconds: 0.15 }).legs[0] < -90);
  assert.ok(Math.abs(quadrupedPoseAt('wave', 'walk', { seconds: 0.15 }).legs[0]) <= 18);
});

test('the highest lift counts a hop on top of the highest pose (celebrate springs 12, a hop 18)', () => {
  assert.equal(highestLift(), 30);
});
