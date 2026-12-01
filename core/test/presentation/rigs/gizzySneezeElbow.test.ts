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
import { ARM, EYES, HEAD, MOUTH, NECK, NOSE, UNIT } from '../../../src/presentation/rigs/gizzy/measures.ts';
import { HEAD_SHAPES } from '../../../src/domain/character/HeadShape.ts';
import { SPECIES, Species } from '../../../src/domain/character/species/Species.ts';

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

// The facing arm as round pieces, as the rig draws it: the upper arm from the shoulder to 12 units past the elbow, the
// forearm from 12 units before the elbow to the fist.
function armPieces(): Piece[] {
  const [shoulder, bend, fist] = [GIZZY_ARMS.right.shoulder, elbow(), gizzyHand(POSE, 'right')];
  const steps = [...Array(81).keys()].map((index) => index / 80);
  const past = 1 + 12 / distance(shoulder, bend);
  const before = -12 / distance(bend, fist);
  const upper = steps.map((step) => ({ at: along(shoulder, bend, step * past), reach: HALF_ARM }));
  const fore = steps.map((step) => ({ at: along(bend, fist, before + step * (1 - before)), reach: HALF_ARM }));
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

const covered = (point: Point) => armPieces().some(({ at, reach }) => distance(at, point) <= reach);

test('the arm crosses in front of the nose (its top and centre) and the mouth', () => {
  assert.ok(covered(face({ x: HEAD.x, y: NOSE.y - NOSE.radiusY })), 'the top of the nose');
  assert.ok(covered(face({ x: HEAD.x, y: NOSE.y })), 'the centre of the nose');
  assert.ok(covered(face({ x: HEAD.x, y: MOUTH.y })), 'the mouth');
});

// A species' own nose (the werewolf's, on its muzzle), from head units to the drawing.
function speciesNoses(): { name: string; top: Point; centre: Point }[] {
  return SPECIES.flatMap((name) => HEAD_SHAPES.flatMap((shape) => Species.parts(name, shape).filter(({ role }) => role === 'nose').map(({ outline }) => {
    const points = outline.points(2).map(({ x, y }) => ({ x: HEAD.x + x * UNIT, y: HEAD.y + y * UNIT }));
    const top = points.reduce((highest, point) => (point.y < highest.y ? point : highest));
    const centre = { x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length };
    return { name: `${name} ${shape}`, top, centre };
  })));
}

test('a species nose (the werewolf on its muzzle) is covered, its top and its centre', () => {
  const noses = speciesNoses();
  assert.ok(noses.some(({ name }) => name.startsWith('werewolf')));
  noses.forEach(({ name, top, centre }) => {
    assert.ok(covered(face(top)), `${name}: top`);
    assert.ok(covered(face(centre)), `${name}: centre`);
  });
});

// The eye as drawn (a rounded rectangle at the largest scale): its outline and inside, sampled.
function eyePoints(side: -1 | 1): Point[] {
  const [halfWidth, halfHeight, corner] = [(EYES.width / 2) * EYE_SCALE, (EYES.height / 2) * EYE_SCALE, EYES.corner * EYE_SCALE];
  const centre = { x: HEAD.x + side * EYES.spacing, y: EYES.y };
  const steps = [...Array(25).keys()].map((index) => index / 24 * 2 - 1);
  const inside = (x: number, y: number) => {
    const dx = Math.max(0, Math.abs(x) - (halfWidth - corner));
    const dy = Math.max(0, Math.abs(y) - (halfHeight - corner));
    return Math.hypot(dx, dy) <= corner;
  };
  const grid = steps.flatMap((u) => steps.map((v) => ({ x: u * halfWidth, y: v * halfHeight })));
  return grid.filter(({ x, y }) => inside(x, y)).map(({ x, y }) => face({ x: centre.x + x, y: centre.y + y }));
}

test('the eyes stay in sight: no piece of the arm reaches into either eye, even the largest', () => {
  for (const side of [-1, 1] as const) {
    const hits = eyePoints(side).filter((point) => armPieces().some(({ at, reach }) => distance(at, point) <= reach));
    assert.equal(hits.length, 0, `eye ${side}: ${JSON.stringify(hits.slice(0, 3))}`);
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

test('the face is pressed into the arm in this pose only: the mouth and the nose are left out (no edge of them peeks out)', () => {
  assert.equal(pose().buriesFace, true);
  assert.ok(POSES.filter((other) => other !== POSE).every((other) => ArmGeometry.for(other).buriesFace === undefined));
});
