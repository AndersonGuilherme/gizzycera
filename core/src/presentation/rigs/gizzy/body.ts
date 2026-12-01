import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { ArmGeometry } from '../../../domain/character/ArmGeometry.ts';
import { sided, turned, type ArmSide, type BodyAnchor, type RigBody } from '../../../domain/character/BodyAnchors.ts';
import { HandReach, type ArmChain, type JointAngles } from '../../../domain/character/HandReach.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { ARM, CHEEKS, HEAD, NECK, NOSE, SHOULDERS } from './measures.ts';

/**
 * The arms, drawn with `rotate(-side · angle)` at each shoulder: the facing (right) one turns one way, the left one the
 * other. The hand point is the palm centre, 10 units past the forearm.
 */
export const GIZZY_ARMS: Readonly<Record<ArmSide, ArmChain>> = {
  left: { shoulder: SHOULDERS.left, upper: ARM.upper, fore: ARM.fore + 10, turn: -1 },
  right: { shoulder: SHOULDERS.right, upper: ARM.upper, fore: ARM.fore + 10, turn: 1 },
};

// The shirt's outline (`outfits/shapes.ts`): from the shoulders at y 300 to the hem, across x 126 – 274.
const TORSO = { left: 126, right: 274, top: 300, bottom: 452 } as const;
const MIDDLE = (TORSO.top + TORSO.bottom) / 2;

// The face points before the head tilts around the neck.
const FACE_POINTS: Readonly<Partial<Record<BodyAnchor, Point>>> = {
  'nose': { x: HEAD.x, y: NOSE.y },
  'head-top': { x: HEAD.x, y: HEAD.y - HEAD.radius },
  'cheek-left': { x: HEAD.x - CHEEKS.x, y: CHEEKS.y },
  'cheek-right': { x: HEAD.x + CHEEKS.x, y: CHEEKS.y },
};

const TRUNK: Readonly<Partial<Record<BodyAnchor, Point>>> = {
  'shoulder-left': SHOULDERS.left,
  'shoulder-right': SHOULDERS.right,
  'belly': { x: NECK.x, y: MIDDLE },
  'back': { x: TORSO.left, y: MIDDLE },
};

function armAngles(pose: Pose, side: ArmSide): JointAngles {
  const { shoulder, elbow, foreshortening } = ArmGeometry.for(pose)[side];
  return { shoulder, elbow, foreshortening };
}

/** Where the palm of one arm is in this pose. */
export const gizzyHand = (pose: Pose, side: ArmSide): Point => HandReach.of(armAngles(pose, side), GIZZY_ARMS[side]);

// A face point as drawn: turned with the head at the neck, then sunk by the pose's dip.
function facePoint(point: Point, pose: Pose): Point {
  const { headTilt, headDip = 0 } = ArmGeometry.for(pose);
  const tilted = turned(point, NECK, headTilt);
  return headDip === 0 ? tilted : { x: tilted.x, y: tilted.y + headDip };
}

function anchors(pose: Pose): Partial<Record<BodyAnchor, Point>> {
  const face = Object.fromEntries(Object.entries(FACE_POINTS).map(([name, point]) => [name, facePoint(point, pose)]));
  const hands = Object.fromEntries((['left', 'right'] as const).map((side) => [sided('hand', side), gizzyHand(pose, side)]));
  return { ...face, ...TRUNK, ...hands };
}

/** The Gizzy body: the face tilts with the head, the hands are the palms at the end of each arm. */
// From the outer edge of the largest eyes (scale 1.4) and their top down to under the mouth.
const FACE = { x: 112, y: 119, width: 176, height: 151 } as const;

export const GIZZY_BODY: RigBody = { anchors, arms: GIZZY_ARMS, armAngles, width: TORSO.right - TORSO.left, face: FACE };
