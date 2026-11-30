import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArmGeometry } from '../../../src/domain/character/ArmGeometry.ts';
import {
  overriddenAngles, overriddenArmPose, overriddenLiaPose, rigTarget, type ArmOverride, type RigFrame,
} from '../../../src/domain/character/ArmOverride.ts';
import { HandReach } from '../../../src/domain/character/HandReach.ts';
import { LiaStyleGeometry } from '../../../src/domain/character/LiaStyleGeometry.ts';
import { reachedHand } from '../../../src/domain/character/ReachedHand.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { GIZZY_ARMS, GIZZY_BODY } from '../../../src/presentation/rigs/gizzy/body.ts';
import { LIA_ARMS } from '../../../src/presentation/rigs/lia-style/body.ts';

const FRAME: RigFrame = { feet: { x: 200, y: 590 }, unit: 0.8, side: 1 };
const LIA_FRAME: RigFrame = { feet: { x: 200, y: 570 }, unit: 0.8, side: 1 };
const REST = { left: 8, right: -8 } as const;
// A reachable rig point in front of the right shoulder (260, 318), as a px offset from the feet.
const offsetTo = (point: Point, frame: RigFrame): Point =>
  ({ x: (point.x - frame.feet.x) * frame.unit * frame.side, y: (point.y - frame.feet.y) * frame.unit });
const TARGET = { x: 360, y: 300 };
const toward = (frame: RigFrame = FRAME, target: Point = TARGET) => offsetTo(target, frame);
const reach = (blend: number, frame: RigFrame = FRAME): ArmOverride => ({ arm: 'right', blend, hand: 'index', toward: toward(frame) });
const near = (actual: Point, expected: Point, tolerance: number) =>
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) < tolerance, `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);

test('with no overrides the pose is the base pose itself', () => {
  const base = ArmGeometry.for('wave');
  assert.equal(overriddenArmPose(base, [], { chains: GIZZY_ARMS, frame: FRAME }), base);
  const lia = LiaStyleGeometry.pose('wave');
  assert.equal(overriddenLiaPose(lia, [], { chains: LIA_ARMS, rest: REST, frame: LIA_FRAME }), lia);
});

test('the target is the screen offset from the feet in rig units, mirrored in x for a character facing left', () => {
  near(rigTarget(toward(), FRAME), TARGET, 1e-9);
  const left: RigFrame = { ...FRAME, side: -1 };
  near(rigTarget(toward(), left), { x: 200 - (TARGET.x - 200), y: TARGET.y }, 1e-9);
});

test('a toward override at blend 0 is exactly the base; at blend 1 the hand lands on the target', () => {
  const base = { shoulder: 8, elbow: -8, foreshortening: 1 };
  assert.deepEqual(overriddenAngles(base, reach(0), { chain: GIZZY_ARMS.right, frame: FRAME }), base);
  const pose = overriddenArmPose(ArmGeometry.for('neutral'), [reach(1)], { chains: GIZZY_ARMS, frame: FRAME });
  near(HandReach.of(pose.right, GIZZY_ARMS.right), rigTarget(toward(), FRAME), 0.5);
  assert.equal(pose.right.foreshortening, 1);
  assert.equal(pose.left, ArmGeometry.for('neutral').left);
});

test('facing left, the same screen offset reaches the mirrored rig point', () => {
  const left: RigFrame = { ...FRAME, side: -1 };
  const mirrored = { x: 200 - (TARGET.x - 200), y: TARGET.y };
  const pose = overriddenArmPose(ArmGeometry.for('neutral'), [{ arm: 'left', blend: 1, hand: 'open', toward: offsetTo(mirrored, left) }], { chains: GIZZY_ARMS, frame: left });
  near(HandReach.of(pose.left, GIZZY_ARMS.left), mirrored, 0.5);
});

test('extend reaches past the target along the shoulder line', () => {
  const extended = { ...reach(1), extend: 0.06 };
  const pose = overriddenArmPose(ArmGeometry.for('neutral'), [extended], { chains: GIZZY_ARMS, frame: FRAME });
  const shoulder = GIZZY_ARMS.right.shoulder;
  const past = { x: shoulder.x + (TARGET.x - shoulder.x) * 1.06, y: shoulder.y + (TARGET.y - shoulder.y) * 1.06 };
  near(HandReach.of(pose.right, GIZZY_ARMS.right), past, 0.5);
});

test('an angles override at blend 1 gives those angles, and carries its hand, wrist and front layer into the arm', () => {
  const override: ArmOverride = { arm: 'right', blend: 1, hand: 'fist', wrist: 12, inFront: true, angles: { shoulder: 40, elbow: 20 } };
  const { right } = overriddenArmPose(ArmGeometry.for('neutral'), [override], { chains: GIZZY_ARMS, frame: FRAME });
  assert.deepEqual(right, { shoulder: 40, elbow: 20, foreshortening: 1, hand: 'fist', wrist: 12, inFront: true });
});

test('the lia pose takes the rest angle off; adding it back lands the hand on the target', () => {
  const target = { x: 330, y: 300 };
  const override: ArmOverride = { arm: 'right', blend: 1, hand: 'open', toward: offsetTo(target, LIA_FRAME) };
  const pose = overriddenLiaPose(LiaStyleGeometry.pose('neutral'), [override], { chains: LIA_ARMS, rest: REST, frame: LIA_FRAME });
  near(HandReach.of({ shoulder: pose.right.shoulder + REST.right, elbow: pose.right.elbow }, LIA_ARMS.right), target, 0.5);
  assert.deepEqual(pose.left, LiaStyleGeometry.pose('neutral').left);
});

test('the reached hand follows the posture\'s overrides for that arm, and the pose\'s hand without them', () => {
  const hand = reachedHand(GIZZY_BODY, { pose: 'neutral', arms: [reach(1)] }, { arm: 'right', frame: FRAME });
  near(hand!, TARGET, 0.5);
  near(reachedHand(GIZZY_BODY, { pose: 'wave' }, { arm: 'right', frame: FRAME })!, GIZZY_BODY.anchors('wave')['hand-right']!, 1e-9);
  assert.equal(reachedHand({ anchors: () => ({}), width: 10 }, { pose: 'neutral' }, { arm: 'right', frame: FRAME }), undefined);
});

// Final review: an override without a wrist of its own leaves the pose's wrist bend as it is (a waving hand stays bent).
test('an override without a wrist eases toward the base wrist, not to 0', () => {
  const base = ArmGeometry.for('wave');
  assert.equal(base.right.wrist, 30);
  for (const blend of [0.25, 0.5, 1]) {
    const { right } = overriddenArmPose(base, [reach(blend)], { chains: GIZZY_ARMS, frame: FRAME });
    assert.equal(right.wrist, 30, `blend ${blend}`);
  }
});
