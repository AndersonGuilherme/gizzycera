import { SeededNoise } from '../../values/SeededNoise.ts';

/** Spec §7: nothing in the frame cycles faster than this (a gait, a wing beat): calm motion reads better and stays safe. */
export const GAIT_LIMITS = { hertz: 2 } as const;

/**
 * How one animal runs its gaits: `phase` (a fraction of a cycle, 0 up to 1) shifts its cycles so that several animals
 * never move in lockstep, and `gentle` (the project's `motion: gentle`) makes them calmer.
 */
export type GaitStyle = Readonly<{ phase: number; gentle: boolean }>;
/** No shift, standard motion. */
export const PLAIN_GAIT: GaitStyle = { phase: 0, gentle: false };

// Index into the id's noise for the gait phase (the props' sway uses index 0).
const PHASE_INDEX = 3;

/** The style of the animal with this id: its phase is fixed by the id, so the same animal always moves the same way. */
export function gaitStyleOf(id: string, gentle: boolean): GaitStyle {
  return { phase: SeededNoise.for(id).fraction(PHASE_INDEX), gentle };
}

/** How far into its cycle a motion at `hertz` is after `seconds`: from 0 (the cycle starts) up to, not including, 1. */
export function cyclePhase(seconds: number, hertz: number): number {
  const cycles = seconds * hertz;
  return cycles - Math.floor(cycles);
}

/** A sine wave at `hertz`, from -1 to 1, starting at 0. */
export function cycleWave(seconds: number, hertz: number): number {
  return Math.sin(2 * Math.PI * cyclePhase(seconds, hertz));
}

/** The seconds a gait at `hertz` reads, shifted by the style's phase (a fraction of one cycle). */
export const shiftedSeconds = (seconds: number, hertz: number, style: GaitStyle): number => seconds + style.phase / hertz;
