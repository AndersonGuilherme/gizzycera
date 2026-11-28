import { cycleWave, PLAIN_GAIT, shiftedSeconds, type GaitStyle } from './Gait.ts';

/**
 * A swimmer at one moment, in its drawing units: the tail's turn around its base (degrees), the body's undulation
 * (negative is up) and the side fin's turn around its root (degrees, positive lifts the tip).
 */
export type SwimPose = Readonly<{ tail: number; bodyY: number; fin: number }>;
export type SwimGaitName = 'swim';

/** How often the swim cycles: a slow, gentle sway, well under the 2 Hz ceiling. */
export const SWIM_GAITS: Readonly<Record<SwimGaitName, Readonly<{ hertz: number }>>> = { swim: { hertz: 0.9 } };

const SWIM = { tail: 15, bob: 4, fin: 12, hertz: SWIM_GAITS.swim.hertz } as const;
// Spec §7: in gentle motion the sway is half as wide, and slower.
const GENTLE_SWIM = { tail: 7.5, bob: 2, fin: 6, hertz: 0.6 } as const;

const styleOf = (gentle: boolean) => (gentle ? GENTLE_SWIM : SWIM);

// The tail sways from side to side; the body rises and sinks a quarter cycle behind it (an undulation, not a bounce)
// and the side fin paddles against the tail.
function swim(seconds: number, gentle: boolean): SwimPose {
  const { tail, bob, fin, hertz } = styleOf(gentle);
  const sway = cycleWave(seconds, hertz);
  const lag = cycleWave(seconds - 1 / (4 * hertz), hertz);
  return { tail: tail * sway, bodyY: bob * lag, fin: 0 - fin * sway };
}

/**
 * The swim as a pure function of the time: the same second always gives the same pose. `style` shifts the cycle by
 * the animal's own phase and calms it in gentle motion.
 */
export class SwimGait {
  static at(_gait: SwimGaitName, seconds: number, style: GaitStyle = PLAIN_GAIT): SwimPose {
    return swim(shiftedSeconds(seconds, styleOf(style.gentle).hertz, style), style.gentle);
  }
}
