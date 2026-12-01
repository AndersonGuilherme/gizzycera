import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSES } from '../../../src/domain/cast/PoseAndExpression.ts';
import { ArmGeometry } from '../../../src/domain/character/ArmGeometry.ts';
import { turned } from '../../../src/domain/character/BodyAnchors.ts';
import { Body } from '../../../src/domain/character/Body.ts';
import { HandReach } from '../../../src/domain/character/HandReach.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import { Fps, Frame } from '../../../src/domain/values/Time.ts';
import { GIZZY_ARMS, GIZZY_BODY, gizzyHand } from '../../../src/presentation/rigs/gizzy/body.ts';
import { ARM, EYES, HEAD, MOUTH, NECK, NOSE } from '../../../src/presentation/rigs/gizzy/measures.ts';

const POSE = 'sneeze-elbow';
// The largest eyes a character may have (eyeScale 1.4), as the face box measures them.
const EYE_SCALE = 1.4;
const FIST_RADIUS = 20 * 1.3;
const HALF_ARM = ARM.thickness / 2;

const pose = () => ArmGeometry.for(POSE);
// A face point as drawn: turned with the head at the neck, then lowered with it.
const face = (point: Point) => {
  const tilted = turned(point, NECK, pose().headTilt);
  return { x: tilted.x, y: tilted.y + (pose().headDip ?? 0) };
};
const elbow = () => HandReach.of({ ...pose().right, elbow: 0 }, { ...GIZZY_ARMS.right, fore: 0 });
const along = (from: Point, to: Point, step: number) => ({ x: from.x + (to.x - from.x) * step, y: from.y + (to.y - from.y) * step });
const distance = (first: Point, second: Point) => Math.hypot(first.x - second.x, first.y - second.y);

type Piece = Readonly<{ at: Point; reach: number }>;

// The facing arm as round pieces: the upper arm from the shoulder to the elbow, the forearm on to the fist.
function armPieces(): Piece[] {
  const [shoulder, bend, fist] = [GIZZY_ARMS.right.shoulder, elbow(), gizzyHand(POSE, 'right')];
  const steps = [...Array(21).keys()].map((index) => index / 20);
  const upper = steps.map((step) => ({ at: along(shoulder, bend, step), reach: HALF_ARM }));
  const fore = steps.map((step) => ({ at: along(bend, fist, step), reach: HALF_ARM }));
  return [...upper, ...fore, { at: fist, reach: FIST_RADIUS }];
}

test('sneeze-elbow is a pose of every rig', () => {
  assert.ok((POSES as readonly string[]).includes(POSE));
});

test('the facing arm is raised and bent in front of the head, with a fist; the other arm hangs', () => {
  const { left, right, headTilt } = pose();
  assert.equal(right.inFront, true);
  assert.equal(right.hand, 'fist');
  assert.ok(right.shoulder > 120, 'the upper arm comes up to the face');
  assert.ok(left.shoulder < 20, 'the other arm hangs');
  assert.ok(headTilt > 0 && headTilt <= 10, 'the head turns a little into the arm');
  assert.ok((pose().headDip ?? 0) > 0, 'and dips into it');
});

test('the elbow is in front of the face, the fist past the far cheek (the crook covers, not the hand)', () => {
  assert.ok(Math.abs(elbow().x - face({ x: HEAD.x, y: MOUTH.y }).x) < 20, `elbow at x ${elbow().x.toFixed(0)}`);
  assert.ok(gizzyHand(POSE, 'right').x < HEAD.x - 60, 'the fist is on the far side of the face');
});

test('the drawn face points (the nose anchor) dip and turn with the head', () => {
  const nose = GIZZY_BODY.anchors(POSE).nose!;
  const expected = face({ x: HEAD.x, y: NOSE.y });
  assert.ok(Math.abs(nose.x - expected.x) < 1e-9 && Math.abs(nose.y - expected.y) < 1e-9);
  assert.deepEqual(GIZZY_BODY.anchors('neutral').nose, { x: HEAD.x, y: NOSE.y }, 'a pose without a dip is as before');
});

test('the arm crosses in front of the nose and the mouth', () => {
  const covered = (point: Point) => armPieces().some(({ at, reach }) => distance(at, point) <= reach);
  assert.ok(covered(face({ x: HEAD.x, y: NOSE.y + NOSE.radiusY })), 'the nose');
  assert.ok(covered(face({ x: HEAD.x, y: MOUTH.y })), 'the mouth');
});

// The highest point of a round piece of the arm (centre `at`, radius `reach`) over the eye's width.
function topOver(at: Point, reach: number, eye: Readonly<{ x: number; halfWidth: number }>): number {
  const gap = Math.max(0, Math.abs(at.x - eye.x) - eye.halfWidth);
  return gap >= reach ? Infinity : at.y - Math.sqrt(reach * reach - gap * gap);
}

test('the eyes stay in sight: nothing of the arm rises over either eye, even the largest', () => {
  const eyes = [-1, 1].map((side) => face({ x: HEAD.x + side * EYES.spacing, y: EYES.y }));
  const halfWidth = (EYES.width * EYE_SCALE) / 2;
  for (const eye of eyes) {
    const bottom = eye.y + (EYES.height * EYE_SCALE) / 2;
    const top = Math.min(...armPieces().map(({ at, reach }) => topOver(at, reach, { x: eye.x, halfWidth })));
    assert.ok(top > bottom, `eye at ${eye.x.toFixed(0)}: arm top ${top.toFixed(1)} over its bottom ${bottom.toFixed(1)}`);
  }
});

test('the body dips and leans into the sneeze, then holds a little forward', () => {
  const body = new Body();
  const context = { pose: POSE, poseStart: Frame.of(0), speaking: false, opening: 0, phase: 0, fps: Fps.DEFAULT } as const;
  const jolt = body.offsetAt(Frame.of(5), context);
  const held = body.offsetAt(Frame.of(60), context);
  const still = body.offsetAt(Frame.of(60), { ...context, pose: 'neutral' });
  assert.ok(jolt.y > held.y && jolt.rotation > held.rotation, 'the sneeze jolts down and forward');
  assert.ok(held.y > still.y && held.rotation > still.rotation, 'then it stays bowed into the arm');
});

test('the mouth is behind the arm in this pose only: the face leaves it out', () => {
  assert.equal(pose().hidesMouth, true);
  assert.ok(POSES.filter((other) => other !== POSE).every((other) => ArmGeometry.for(other).hidesMouth === undefined));
});
