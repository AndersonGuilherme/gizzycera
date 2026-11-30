import type { FigureBody } from '../stage/contactBodies.ts';
import type { JointAngles } from './HandReach.ts';

/**
 * One side of a hug, in the rig's own arm-chain angles (facing right, toward the other): both arms, whether they go over
 * the other's back (`inFront`: the front one, drawn after the other) or behind the front body (the back one: only the
 * hands come around), and the head's tilt toward the other (degrees).
 */
export type HugArms = Readonly<{ left: JointAngles; right: JointAngles; inFront: boolean; headTilt: number }>;
/** A hug between two rigs: the front one's arms and the back one's. */
export type HugPose = Readonly<{ front: HugArms; back: HugArms }>;

const angles = (shoulder: number, elbow: number): JointAngles => ({ shoulder, elbow });

// A side hug, authored against stills of each pairing where it stands (test/fixtures/stage/hug-*.json) and aimed with a
// two-link solve there: the front one's near arm arcs over the other's shoulders, its hand on top of them (a lia-style
// arm, shorter, reaches the near shoulder); the back one's near arm goes around the front one's waist, behind its body;
// both far arms hang relaxed. A Gizzy angle turns its arm outward when positive; a lia-style one turns both arms toward
// the other when negative (its chain angles include each shoulder's rest).
const GIZZY_HANGING = angles(10, -12);
const LIA_HANGING = angles(12, -10);
const GIZZY_FRONT = (right: JointAngles): HugArms => ({ left: GIZZY_HANGING, right, inFront: true, headTilt: 4 });
const LIA_FRONT = (right: JointAngles): HugArms => ({ left: LIA_HANGING, right, inFront: true, headTilt: 4 });
const GIZZY_BACK: HugArms = { left: GIZZY_HANGING, right: angles(56, 28), inFront: false, headTilt: 4 };
const LIA_BACK: HugArms = { left: LIA_HANGING, right: angles(-56, -28), inFront: false, headTilt: 4 };

/** The hug poses of every armed pairing, keyed `'<front rig>+<back rig>'`. */
export const HUG_POSES: Readonly<Record<string, HugPose>> = {
  'gizzy+gizzy': { front: GIZZY_FRONT(angles(107, -28)), back: GIZZY_BACK },
  'gizzy+lia-style': { front: GIZZY_FRONT(angles(106, -28)), back: LIA_BACK },
  'lia-style+gizzy': { front: LIA_FRONT(angles(-110, 28)), back: GIZZY_BACK },
  'lia-style+lia-style': { front: LIA_FRONT(angles(-108, 28)), back: LIA_BACK },
};

/** The hug pose of a front rig with a back rig; none for a pairing without arms on both sides (an animal). */
export const hugPoseOf = (front: string, back: string): HugPose | undefined => HUG_POSES[`${front}+${back}`];

// Hugging, the bodies overlap by this share of their width.
const OVERLAP = 0.15;

/** A body's width as a hug overlaps it: its widest part (px), the head on these rigs. */
const widthOf = (body: FigureBody): number => Math.max(body.width, body.head);

/** How far apart (px) two hugging bodies' centres are: (1 − 0.15) × their mean width. */
export const hugDistance = (front: FigureBody, back: FigureBody): number => (1 - OVERLAP) * ((widthOf(front) + widthOf(back)) / 2);

/** How far apart (px) two bodies' centres are when their heads just touch: the mean of the heads' widths. */
export const touchingDistance = (front: FigureBody, back: FigureBody): number => (front.head + back.head) / 2;
