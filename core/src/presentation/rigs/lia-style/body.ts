import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { sided, turned, type ArmSide, type BodyAnchor, type RigBody } from '../../../domain/character/BodyAnchors.ts';
import { HandReach, type ArmChain, type JointAngles } from '../../../domain/character/HandReach.ts';
import { LiaStyleGeometry } from '../../../domain/character/LiaStyleGeometry.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { Hair } from './parameters.ts';
import { ARM, EYES, FEET, HEAD, MOUTH, NECK, SHOULDERS } from './measures.ts';

/** Both arms are drawn with `rotate(+angle)` on top of the shoulder's rest angle; the hand is a circle at the end. */
export const LIA_ARMS: Readonly<Record<ArmSide, ArmChain>> = {
  left: { shoulder: SHOULDERS.left, upper: ARM.upper, fore: ARM.hand, turn: -1 },
  right: { shoulder: SHOULDERS.right, upper: ARM.upper, fore: ARM.hand, turn: -1 },
};

// The hoodie's outline (`Outfit.tsx`): from the shoulders at y 296 to the hem at y 420, across x 120 – 280.
const TORSO = { left: 120, right: 280, top: 296, bottom: 420 } as const;
const MIDDLE = (TORSO.top + TORSO.bottom) / 2;

// The face points before the head tilts around the neck: no drawn nose (halfway between the eyes and the mouth), the
// cheeks on the blush (`Head.tsx`).
const FACE: Readonly<Partial<Record<BodyAnchor, Point>>> = {
  'nose': { x: HEAD.x, y: (EYES.y + MOUTH.y) / 2 },
  'head-top': { x: HEAD.x, y: HEAD.y - HEAD.radiusY },
  'cheek-left': { x: 128, y: 238 },
  'cheek-right': { x: 272, y: 238 },
};

const TRUNK: Readonly<Partial<Record<BodyAnchor, Point>>> = {
  'belly': { x: NECK.x, y: MIDDLE },
  'back': { x: TORSO.left, y: MIDDLE },
};

// The shoulders stay where the arm chains hang from, so each hand anchor stays the end of its chain.
const SHOULDER_ANCHORS: Readonly<Partial<Record<BodyAnchor, Point>>> = { 'shoulder-left': SHOULDERS.left, 'shoulder-right': SHOULDERS.right };

const turnedAll = (points: Readonly<Partial<Record<BodyAnchor, Point>>>, pivot: Point, degrees: number) =>
  Object.fromEntries(Object.entries(points).map(([name, point]) => [name, turned(point, pivot, degrees)]));

function armAngles(pose: Pose, side: ArmSide): JointAngles {
  const arm = LiaStyleGeometry.pose(pose)[side];
  return { shoulder: SHOULDERS[side].rest + arm.shoulder, elbow: arm.elbow };
}

/** Where the hand of one arm is in this pose. */
export const liaStyleHand = (pose: Pose, side: ArmSide): Point => HandReach.of(armAngles(pose, side), LIA_ARMS[side]);

function anchors(pose: Pose): Partial<Record<BodyAnchor, Point>> {
  const { headTilt, lean } = LiaStyleGeometry.pose(pose);
  const face = turnedAll(turnedAll(FACE, NECK, headTilt), FEET, lean);
  const hands = Object.fromEntries((['left', 'right'] as const).map((side) => [sided('hand', side), liaStyleHand(pose, side)]));
  return { ...face, ...turnedAll(TRUNK, FEET, lean), ...SHOULDER_ANCHORS, ...hands };
}

/**
 * The lia-style body: the face tilts with the head, and the face and the trunk lean with the body around the feet, as
 * drawn; the shoulders and the hands are the arm chains', unleaned (`hand` ignores the lean too: 1.5° at most, `point`).
 */
// The box each hair's front layer draws in (`Hair.tsx`'s paths: the fringe's lock out to x 30, the bun on top), around
// the head's own ellipse; the long hair's back panel hangs behind the head and is left out, as a character that touches
// someone is drawn behind it.
export const LIA_HEAD_BOXES: Readonly<Record<Hair, Rectangle>> = {
  long: { x: 26, y: 44, width: 300, height: 256 },
  short: { x: 58, y: 10, width: 288, height: 290 },
  shaved: { x: 82, y: 60, width: 236, height: 240 },
  bun: { x: 26, y: 6, width: 315, height: 294 },
};

/** The same with all the hair: the long hair's back panel hangs down to the shoulders. */
export const LIA_FULL_HEAD_BOXES: Readonly<Record<Hair, Rectangle>> = { ...LIA_HEAD_BOXES, long: { x: 26, y: 44, width: 316, height: 310 } };

export const LIA_STYLE_BODY: RigBody = {
  anchors, arms: LIA_ARMS, armAngles, width: TORSO.right - TORSO.left,
  // From the outer edge of the eyes and their top down to under the mouth.
  face: { x: EYES.left - EYES.radius, y: EYES.y - EYES.radius, width: EYES.right - EYES.left + 2 * EYES.radius, height: MOUTH.y + 16 - (EYES.y - EYES.radius) },
};
