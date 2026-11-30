import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { sided, turned, type ArmSide, type BodyAnchor, type RigBody } from '../../../domain/character/BodyAnchors.ts';
import { HandReach, type ArmChain, type JointAngles } from '../../../domain/character/HandReach.ts';
import { LiaStyleGeometry } from '../../../domain/character/LiaStyleGeometry.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { ARM, EYES, HEAD, MOUTH, NECK, SHOULDERS } from './measures.ts';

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
  'shoulder-left': SHOULDERS.left,
  'shoulder-right': SHOULDERS.right,
  'belly': { x: NECK.x, y: MIDDLE },
  'back': { x: TORSO.left, y: MIDDLE },
};

function armAngles(pose: Pose, side: ArmSide): JointAngles {
  const arm = LiaStyleGeometry.pose(pose)[side];
  return { shoulder: SHOULDERS[side].rest + arm.shoulder, elbow: arm.elbow };
}

/** Where the hand of one arm is in this pose. */
export const liaStyleHand = (pose: Pose, side: ArmSide): Point => HandReach.of(armAngles(pose, side), LIA_ARMS[side]);

function anchors(pose: Pose): Partial<Record<BodyAnchor, Point>> {
  const tilt = LiaStyleGeometry.pose(pose).headTilt;
  const face = Object.fromEntries(Object.entries(FACE).map(([name, point]) => [name, turned(point, NECK, tilt)]));
  const hands = Object.fromEntries((['left', 'right'] as const).map((side) => [sided('hand', side), liaStyleHand(pose, side)]));
  return { ...face, ...TRUNK, ...hands };
}

/** The lia-style body: the face tilts with the head, the hands are at the end of each arm (the body's lean aside). */
export const LIA_STYLE_BODY: RigBody = { anchors, arms: LIA_ARMS, armAngles, width: TORSO.right - TORSO.left };
