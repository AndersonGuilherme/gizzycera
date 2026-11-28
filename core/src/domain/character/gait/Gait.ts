/** Spec §7: nothing in the frame cycles faster than this (a gait, a wing beat): calm motion reads better and stays safe. */
export const GAIT_LIMITS = { hertz: 2 } as const;

/** How far into its cycle a motion at `hertz` is after `seconds`: from 0 (the cycle starts) up to, not including, 1. */
export function cyclePhase(seconds: number, hertz: number): number {
  const cycles = seconds * hertz;
  return cycles - Math.floor(cycles);
}

/** A sine wave at `hertz`, from -1 to 1, starting at 0. */
export function cycleWave(seconds: number, hertz: number): number {
  return Math.sin(2 * Math.PI * cyclePhase(seconds, hertz));
}
