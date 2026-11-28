import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { QUADRUPED_HIGHEST_LIFT, QuadrupedGait, type QuadrupedGaitName, type QuadrupedPose } from '../../../domain/character/gait/QuadrupedGait.ts';
import type { AnimalMotion } from '../../../domain/script/StageElements.ts';

// `paw` is the near front leg's turn (negative lifts it forward), `crouch` the body's drop (negative springs up).
const still = (headTilt: number, tail: number, { crouch = 0, paw = 0 } = {}): QuadrupedPose => ({ legs: [paw, 0, 0, 0], bodyY: crouch, tail, headTilt });

/**
 * The cast poses as an animal plays them: the head tilts, the tail lifts or droops, the front paw comes up (a negative
 * leg turn brings the foot forward) and the body crouches or springs.
 */
const POSES: Readonly<Record<Pose, QuadrupedPose>> = {
  'neutral': still(0, 0),
  'explain': still(-4, 6, { paw: -36 }),
  'point': still(-3, 0, { paw: -70 }),
  'wave': still(6, 10, { paw: -112 }),
  'raise': still(-10, 14, { crouch: -4 }),
  'think': still(12, 16),
  'shrug': still(-8, -12, { crouch: 3 }),
  'celebrate': { legs: [22, 22, -22, -22], bodyY: -12, tail: 20, headTilt: -6 },
  'hand-on-head': still(14, -8, { crouch: 2, paw: -124 }),
  'hands-on-mouth': still(8, -14, { crouch: 5, paw: -142 }),
};

const GAITS: ReadonlySet<AnimalMotion> = new Set(['walk', 'hop']);

/**
 * The motion it shows: the gait the scene asks for (an extra's `motion`), else its own way of travelling while the stage
 * moves it (a cast member walking along a path), else none.
 */
export function motionOf(given: Readonly<{ gait?: AnimalMotion; moving?: boolean }>, travel: AnimalMotion): AnimalMotion | undefined {
  return given.gait ?? (given.moving ? travel : undefined);
}

/** The highest the body rises, in drawing units: the highest pose (celebrate's spring) with a hop on top. */
export const highestLift = (): number => QUADRUPED_HIGHEST_LIFT - Math.min(...Object.values(POSES).map(({ bodyY }) => bodyY));

/** The gait it shows: walking or hopping when told to, otherwise standing (idle). */
export const gaitOf = (motion: AnimalMotion | undefined): QuadrupedGaitName => (motion && GAITS.has(motion) ? (motion as QuadrupedGaitName) : 'idle');

/**
 * The body at this second: the pose with the gait on top. Standing keeps the pose's legs (a raised paw) and adds the
 * tail sway and the breath; walking and hopping move the legs themselves.
 */
export function quadrupedPoseAt(pose: Pose, motion: AnimalMotion | undefined, seconds: number): QuadrupedPose {
  const gait = gaitOf(motion);
  const [posed, moving] = [POSES[pose], QuadrupedGait.at(gait, seconds)];
  const legs = gait === 'idle' ? posed.legs : moving.legs;
  return { legs, bodyY: posed.bodyY + moving.bodyY, tail: posed.tail + moving.tail, headTilt: posed.headTilt + moving.headTilt };
}
