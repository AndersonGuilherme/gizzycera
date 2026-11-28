import { cyclePhase, cycleWave, PLAIN_GAIT, shiftedSeconds, type GaitStyle } from './Gait.ts';

/**
 * A four-legged body at one moment, in its drawing units: each leg's turn around its shoulder or hip (front-near,
 * front-far, back-near, back-far; positive swings the foot back), the body's lift (negative is up), the tail's turn
 * around its base and the head's tilt, in degrees.
 */
export type QuadrupedPose = Readonly<{ legs: readonly [number, number, number, number]; bodyY: number; tail: number; headTilt: number }>;
export type QuadrupedGaitName = 'idle' | 'walk' | 'hop';

/** How often each gait cycles. */
export const QUADRUPED_GAITS: Readonly<Record<QuadrupedGaitName, Readonly<{ hertz: number }>>> = {
  idle: { hertz: 0.5 }, walk: { hertz: 1.6 }, hop: { hertz: 1.2 },
};

// The lifts are written `0 - x` so a body on the ground is at a plain 0, not -0.
const WALK = { swing: 18, bob: 3, tail: 5, nod: 2 } as const;
const IDLE = { tail: 8, breath: 1.2 } as const;
const HOP = { height: 18, tuck: 24, tail: 14 } as const;

/** The highest any gait lifts the body (a hop), in drawing units: how far above its drawing an animal may reach. */
export const QUADRUPED_HIGHEST_LIFT = HOP.height;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
// A leg swung out of plumb lifts its foot by (1 - cos) of its length: the body drops by as much, scaled so that the
// full swing drops it `WALK.bob`, so the feet stay on the ground.
const dropOf = (swing: number) => (WALK.bob * (1 - Math.cos(radians(swing)))) / (1 - Math.cos(radians(WALK.swing)));

const STILL_LEGS = [0, 0, 0, 0] as const;

// The near and far legs of a pair swing against each other, and the front-near leg steps with the back-far one; the
// body bobs down as the legs swing out. A gentle walk swings half as far (spec §7).
function walk(seconds: number, gentle: boolean): QuadrupedPose {
  const { hertz } = QUADRUPED_GAITS.walk;
  const swing = (gentle ? WALK.swing / 2 : WALK.swing) * cycleWave(seconds, hertz);
  const nod = WALK.nod * cycleWave(seconds, 2 * hertz);
  return { legs: [swing, -swing, -swing, swing], bodyY: dropOf(swing), tail: WALK.tail * cycleWave(seconds, hertz), headTilt: nod };
}

// Legs still, the tail swaying, the body rising a little with each breath.
function idle(seconds: number): QuadrupedPose {
  const { hertz } = QUADRUPED_GAITS.idle;
  const breath = (1 - Math.cos(2 * Math.PI * cyclePhase(seconds, hertz))) / 2;
  return { legs: STILL_LEGS, bodyY: 0 - IDLE.breath * breath, tail: IDLE.tail * cycleWave(seconds, hertz), headTilt: 0 };
}

// One hop per cycle: up in an arch and down, the front legs folding back and the back legs forward while in the air.
function hop(seconds: number): QuadrupedPose {
  const air = Math.sin(Math.PI * cyclePhase(seconds, QUADRUPED_GAITS.hop.hertz));
  const tuck = HOP.tuck * air;
  return { legs: [tuck, tuck, -tuck, -tuck], bodyY: 0 - HOP.height * air, tail: HOP.tail * air, headTilt: 0 };
}

const GAITS: Readonly<Record<QuadrupedGaitName, (seconds: number, gentle: boolean) => QuadrupedPose>> = { idle, walk, hop };

/**
 * The four-legged gaits as pure functions of the time: the same second always gives the same pose. `style` shifts the
 * cycle by the animal's own phase and calms the walk in gentle motion.
 */
export class QuadrupedGait {
  static at(gait: QuadrupedGaitName, seconds: number, style: GaitStyle = PLAIN_GAIT): QuadrupedPose {
    return GAITS[gait](shiftedSeconds(seconds, QUADRUPED_GAITS[gait].hertz, style), style.gentle);
  }
}
