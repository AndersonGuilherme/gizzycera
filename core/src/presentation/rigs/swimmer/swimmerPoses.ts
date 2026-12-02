import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { SwimGait } from '../../../domain/character/gait/SwimGait.ts';
import type { GaitTime } from '../animals/animalLook.ts';

/**
 * A swimmer at one moment: the side fin's turn from resting along the body (positive lifts the tip up and over,
 * negative brings it down and forward), the tail's turn, the body's undulation (negative is up) and the whole body's
 * tilt (negative lifts the nose).
 */
export type SwimmerPose = Readonly<{ fin: number; tail: number; bodyY: number; tilt: number }>;

const still = (fin: number, tilt: number, { tail = 0, rise = 0 } = {}): SwimmerPose => ({ fin, tail, bodyY: rise, tilt });

/**
 * The cast poses as a fish plays them: the side fin gestures (up for a wave, forward to point or over the mouth), the
 * nose tips up or down, the tail flicks and the body rises or sinks.
 */
const POSES: Readonly<Record<Pose, SwimmerPose>> = {
  'neutral': still(0, 0),
  'explain': still(40, -3, { tail: 6 }),
  'point': still(-140, -4),
  'wave': still(80, 4, { tail: 8 }),
  'raise': still(96, -8, { tail: 10, rise: -4 }),
  'think': still(-162, -8, { tail: 6 }),
  'shrug': still(50, 5, { tail: -8, rise: 3 }),
  'celebrate': still(88, -8, { tail: 14, rise: -10 }),
  'hand-on-head': still(124, 6, { tail: -6, rise: 2 }),
  'hands-on-mouth': still(-176, 6, { tail: -10, rise: 3 }),
  'sneeze-elbow': still(-168, 6, { tail: 8, rise: 3 }),
  'hands-in-pocket': still(0, 0),
  goalkeeper: still(88, -8, { tail: 14, rise: -10 }),
  'reach-up': still(96, -8, { tail: 10, rise: -4 }),
  'head-tilt': still(-162, -8, { tail: 6 }),
};

/** The pose as it is held, without the swim on top. */
export const swimmerStill = (pose: Pose): SwimmerPose => POSES[pose];

// A side fin turned further than this either way reaches past the head: it is drawn in front of it.
const FRONT = 110;

/** Whether the side fin at this turn comes out in front of the head (pointing, over the head or the mouth). */
export const finInFront = (fin: number): boolean => Math.abs(fin) > FRONT;

/**
 * The body at this second: the pose with the swim on top. A swimmer always swims (standing idle it swims in place), at
 * the animal's own phase and calmer in gentle motion; the side fin keeps the pose's gesture and paddles on it.
 */
export function swimmerPoseAt(pose: Pose, { seconds, phase = 0, gentle = false }: GaitTime): SwimmerPose {
  const [posed, swimming] = [POSES[pose], SwimGait.at('swim', seconds, { phase, gentle })];
  return { fin: posed.fin + swimming.fin, tail: posed.tail + swimming.tail, bodyY: posed.bodyY + swimming.bodyY, tilt: posed.tilt };
}
