import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { BirdGait, type BirdGaitName, type BirdPose } from '../../../domain/character/gait/BirdGait.ts';
import type { AnimalMotion } from '../../../domain/script/StageElements.ts';
import type { GaitTime } from '../animals/animalLook.ts';

// `wing` is the near wing's turn from folded (positive lifts the tip up and over, negative brings it forward), `crouch`
// the body's drop (negative springs up).
const still = (wing: number, headTilt: number, { tail = 0, crouch = 0 } = {}): BirdPose => ({ wing, bodyY: crouch, headTilt, tail });

/**
 * The cast poses as a bird plays them: the near wing gestures (up for a wave, forward to point or to cover the beak), the
 * head tilts, the tail lifts or droops and the body crouches or springs.
 */
const POSES: Readonly<Record<Pose, BirdPose>> = {
  'neutral': still(0, 0),
  'explain': still(34, -4, { tail: 6 }),
  'point': still(-150, -3),
  'wave': still(76, 6, { tail: 10 }),
  'raise': still(98, -10, { tail: 12, crouch: -4 }),
  'think': still(-136, 12, { tail: 14 }),
  'shrug': still(48, -8, { tail: -10, crouch: 3 }),
  'celebrate': still(88, -6, { tail: 18, crouch: -12 }),
  'hand-on-head': still(112, 12, { tail: -8, crouch: 2 }),
  'hands-on-mouth': still(-160, 8, { tail: -12, crouch: 4 }),
  // A sneeze into the wing: the wing to the beak, the head bowed into it.
  'sneeze-elbow': still(-150, 8, { tail: 10, crouch: 4 }),
  'hands-in-pocket': still(0, 0),
  goalkeeper: still(88, -6, { tail: 18, crouch: -12 }),
  'reach-up': still(98, -10, { tail: 12, crouch: -4 }),
  'head-tilt': still(-136, 12, { tail: 14 }),
};

/** The pose as it is held, without the gait on top (where a touch lands on a perched bird). */
export const birdStill = (pose: Pose): BirdPose => POSES[pose];

/** In flight the wings beat around this turn, spread up and back, instead of around folded. */
export const FLIGHT_SPREAD = 50;
/** In flight the wings open larger than folded, and the far one shows a little above the near one. */
export const FLIGHT_WING = { scale: 1.35, farLead: 16 } as const;

/** How the two wings are drawn at a wing turn: each one's turn and their size against folded. */
export type Wings = Readonly<{ near: number; far: number; scale: number }>;

const GAITS: ReadonlySet<AnimalMotion> = new Set(['hop', 'fly']);

/** The gait it shows: hopping or flying when told to, otherwise perched (idle). */
export const birdGaitOf = (motion: AnimalMotion | undefined): BirdGaitName => (motion && GAITS.has(motion) ? (motion as BirdGaitName) : 'idle');

/** Whether it is in the air: no shadow, legs tucked, wings spread. */
export const isFlying = (motion: AnimalMotion | undefined): boolean => birdGaitOf(motion) === 'fly';

/** The wings at this turn: as folded while perched or hopping; larger, the far one leading, in flight. */
export const wingsOf = (wing: number, flying: boolean): Wings =>
  (flying ? { near: wing, far: wing + FLIGHT_WING.farLead, scale: FLIGHT_WING.scale } : { near: wing, far: wing, scale: 1 });

/**
 * The body at this second: the pose with the gait on top. Perched keeps the pose's wing (a wave) and adds the peck and
 * the breath; hopping flicks the wings and flying beats them, spread. The gait runs at the animal's own phase and calmer
 * in gentle motion.
 */
export function birdPoseAt(pose: Pose, motion: AnimalMotion | undefined, { seconds, phase = 0, gentle = false }: GaitTime): BirdPose {
  const gait = birdGaitOf(motion);
  const [posed, moving] = [POSES[pose], BirdGait.at(gait, seconds, { phase, gentle })];
  const wings: Readonly<Record<BirdGaitName, number>> = { idle: posed.wing, hop: moving.wing, fly: FLIGHT_SPREAD + moving.wing };
  return { wing: wings[gait], bodyY: posed.bodyY + moving.bodyY, headTilt: posed.headTilt + moving.headTilt, tail: posed.tail + moving.tail };
}
