import { cyclePhase, cycleWave, PLAIN_GAIT, shiftedSeconds, type GaitStyle } from './Gait.ts';

/**
 * A bird at one moment, in its drawing units: the wings' turn around the shoulder (degrees from folded; positive lifts the
 * tip), the body's lift (negative is up), the head's tilt (positive tips it forward, a peck) and the tail's turn.
 */
export type BirdPose = Readonly<{ wing: number; bodyY: number; headTilt: number; tail: number }>;
export type BirdGaitName = 'idle' | 'hop' | 'fly';

/** How often each gait cycles: a slow peck, a hop and a gentle wing beat, all under the 2 Hz ceiling. */
export const BIRD_GAITS: Readonly<Record<BirdGaitName, Readonly<{ hertz: number }>>> = {
  idle: { hertz: 0.4 }, hop: { hertz: 1.5 }, fly: { hertz: 1.8 },
};

// The lifts are written `0 - x` so a body on the ground is at a plain 0, not -0.
const IDLE = { peck: 10, breath: 1, tail: 4 } as const;
const HOP = { height: 16, wing: 8, tail: 10 } as const;
const FLY = { wing: 40, bob: 6, tail: 6 } as const;
// Spec §7, no flapping crowds: in gentle motion the wings beat half as wide, slower.
const GENTLE_FLY = { wing: 20, bob: 3, tail: 3, hertz: 1.2 } as const;

/** The highest any gait lifts the body (a hop), in drawing units. */
export const BIRD_HIGHEST_LIFT = HOP.height;

// The head dips forward once a cycle and comes back (0 at the start), the body breathing with it.
function idle(seconds: number): BirdPose {
  const { hertz } = BIRD_GAITS.idle;
  const peck = (1 - Math.cos(2 * Math.PI * cyclePhase(seconds, hertz))) / 2;
  return { wing: 0, bodyY: 0 - IDLE.breath * peck, headTilt: IDLE.peck * peck, tail: IDLE.tail * cycleWave(seconds, hertz) };
}

// One hop per cycle: up in an arch and down, the wings and the tail flicking up while in the air.
function hop(seconds: number): BirdPose {
  const air = Math.sin(Math.PI * cyclePhase(seconds, BIRD_GAITS.hop.hertz));
  return { wing: HOP.wing * air, bodyY: 0 - HOP.height * air, headTilt: 0, tail: HOP.tail * air };
}

// The wings beat up and down; the body sinks as they rise and lifts on the downstroke, the tail steering against it.
function fly(seconds: number, gentle: boolean): BirdPose {
  const { wing, bob, tail, hertz } = gentle ? GENTLE_FLY : { ...FLY, hertz: BIRD_GAITS.fly.hertz };
  const beat = cycleWave(seconds, hertz);
  return { wing: wing * beat, bodyY: bob * beat, headTilt: 0, tail: 0 - tail * beat };
}

const GAITS: Readonly<Record<BirdGaitName, (seconds: number, gentle: boolean) => BirdPose>> = { idle, hop, fly };

const hertzOf = (gait: BirdGaitName, gentle: boolean) => (gait === 'fly' && gentle ? GENTLE_FLY.hertz : BIRD_GAITS[gait].hertz);

/**
 * The bird gaits as pure functions of the time: the same second always gives the same pose. `style` shifts the cycle
 * by the animal's own phase and calms the flight in gentle motion.
 */
export class BirdGait {
  static at(gait: BirdGaitName, seconds: number, style: GaitStyle = PLAIN_GAIT): BirdPose {
    return GAITS[gait](shiftedSeconds(seconds, hertzOf(gait, style.gentle), style), style.gentle);
  }
}
