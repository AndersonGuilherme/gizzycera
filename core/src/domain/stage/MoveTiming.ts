import { ELEMENT_MOTION_LIMITS } from '../safety/ElementMotion.ts';
import type { MotionMode } from '../camera/MotionMode.ts';
import type { MoveEasing } from '../script/StageElements.ts';

export const MOVE_KINDS = ['travel', 'throw'] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

/** A move of `distance` frame widths. */
export type Travel = Readonly<{ distance: number; easing: MoveEasing; kind: MoveKind; mode: MotionMode }>;

const STEP = 1 / 30;
const EPSILON = 1e-9;
const { travelPerSecond, throwPeakPerSecond, throwFastSeconds, gentleShare, autoStretch } = ELEMENT_MOTION_LIMITS;

/** `smooth` is smoothstep, `soft` a cosine ease; `peak` is the fastest instant over the average speed. */
const CURVES: Readonly<Record<MoveEasing, Readonly<{ peak: number; at: (fraction: number) => number }>>> = {
  smooth: { peak: 1.5, at: (fraction) => 3 * fraction ** 2 - 2 * fraction ** 3 },
  // (1 − cos πf) / 2, written with a sine so the midpoint is exactly 0.5
  soft: { peak: Math.PI / 2, at: (fraction) => (1 - Math.sin(Math.PI * (0.5 - fraction))) / 2 },
};

const shareOf = (mode: MotionMode): number => (mode === 'gentle' ? gentleShare : 1);
const travelCap = (travel: Travel): number => travelPerSecond * shareOf(travel.mode);
const peakCap = (travel: Travel): number => (travel.kind === 'throw' ? throwPeakPerSecond : travelPerSecond) * shareOf(travel.mode);

/** The shortest throw that peaks under its cap and spends little time above the travel cap, stepping up from the peak bound. */
function throwSeconds(travel: Travel, ceiling: number): number {
  let seconds = (CURVES[travel.easing].peak * travel.distance) / peakCap(travel);
  while (seconds < ceiling && MoveTiming.fastSeconds(travel, seconds) > throwFastSeconds + EPSILON) seconds += STEP;
  return Math.min(seconds, ceiling);
}

/** Timing of a move of a prop or animal: never faster than the caps, eased at both ends. */
export class MoveTiming {
  /** The shortest duration the move may have. */
  static minimumSeconds(travel: Travel): number {
    const byTravel = (CURVES[travel.easing].peak * travel.distance) / travelCap(travel);
    return travel.kind === 'throw' ? throwSeconds(travel, byTravel) : byTravel;
  }

  /** The asked duration raised to the minimum; without one, the minimum stretched to feel comfortable. */
  static secondsFor(travel: Travel, asked?: number): number {
    const minimum = MoveTiming.minimumSeconds(travel);
    return asked === undefined ? minimum * autoStretch : Math.max(asked, minimum);
  }

  /** The fastest instant, in frame widths per second. */
  static peakSpeed(travel: Travel, seconds: number): number {
    return (CURVES[travel.easing].peak * travel.distance) / seconds;
  }

  /** Time spent above the travel cap (halved in gentle mode). */
  static fastSeconds(travel: Travel, seconds: number): number {
    const cap = travelCap(travel);
    if (travel.easing === 'smooth') return MoveTiming.#fastSmooth(travel.distance, seconds, cap);
    const peak = MoveTiming.peakSpeed(travel, seconds);
    return peak > cap ? seconds * (1 - (2 / Math.PI) * Math.asin(cap / peak)) : 0;
  }

  /** The eased progress from 0 to 1 of a move, `fraction` of the way through its time. */
  static progressAt(easing: MoveEasing, fraction: number): number {
    return CURVES[easing].at(Math.min(1, Math.max(0, fraction)));
  }

  static #fastSmooth(distance: number, seconds: number, cap: number): number {
    const share = (cap * seconds) / (6 * distance);
    return 4 * share >= 1 ? 0 : seconds * Math.sqrt(1 - 4 * share);
  }
}
