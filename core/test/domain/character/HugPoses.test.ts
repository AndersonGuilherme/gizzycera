import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HUG_POSES, hugDistance, hugPoseOf, touchingDistance } from '../../../src/domain/character/HugPoses.ts';
import type { FigureBody } from '../../../src/domain/stage/contactBodies.ts';

// Task 10: a hug is an authored paired pose per rig pairing, keyed '<front rig>+<back rig>'.
const PAIRINGS = ['gizzy+gizzy', 'gizzy+lia-style', 'lia-style+gizzy', 'lia-style+lia-style'];

test('every armed pairing has a front and a back pose, no elbow bent past 150°', () => {
  assert.deepEqual(Object.keys(HUG_POSES).sort(), [...PAIRINGS].sort());
  for (const [pairing, { front, back }] of Object.entries(HUG_POSES)) {
    const elbows = [front.left, front.right, back.left, back.right].map(({ elbow }) => elbow);
    assert.ok(elbows.every((elbow) => Math.abs(elbow) <= 150), `${pairing}: ${elbows.join(', ')}`);
    assert.equal(front.inFront, true, `${pairing}: the front one's arms go over the other's back`);
    assert.equal(back.inFront, false, `${pairing}: the back one's arms go behind the front body`);
  }
});

test('hugPoseOf finds a pairing either way round and nothing for an animal', () => {
  assert.equal(hugPoseOf('gizzy', 'lia-style'), HUG_POSES['gizzy+lia-style']);
  assert.equal(hugPoseOf('lia-style', 'gizzy'), HUG_POSES['lia-style+gizzy']);
  assert.equal(hugPoseOf('gizzy', 'quadruped'), undefined);
  assert.equal(hugPoseOf('bird', 'gizzy'), undefined);
});

// A Gizzy body at scale 1: its torso 148 units wide, its head (the widest part) 256.
const gizzy = { width: 148, head: 256 } as FigureBody;

test('hugDistance: the centres (1 − 0.15) × the mean width apart, the width the widest part (the head)', () => {
  assert.ok(Math.abs(hugDistance(gizzy, gizzy) - 217.6) < 1e-9);
  const lia = { width: 160, head: 228 } as FigureBody;
  assert.ok(Math.abs(hugDistance(gizzy, lia) - 0.85 * (256 + 228) / 2) < 1e-9);
});

test('touchingDistance: the centres where the heads just touch', () => {
  assert.equal(touchingDistance(gizzy, gizzy), 256);
  assert.equal(touchingDistance(gizzy, { width: 160, head: 228 } as FigureBody), 242);
});
