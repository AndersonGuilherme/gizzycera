import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import type { ArmStyle } from './kidArms.ts';
import type { KidMeasures } from './kidMeasures.ts';
import type { Art } from './svgArt.ts';

/**
 * What a kid's drawing reads in a frame: its state, the character's id (its clips), the video time (secondary motion
 * runs on it, so it never restarts) and how lively the kid is now (0 still, 1 talking or walking).
 */
export type KidLook = Readonly<{ state: CharacterState; id: string; seconds: number; lively: number }>;

/**
 * A kid drawn from the approved art (art units, feet at 0, 0, the 3/4 view facing right): what goes behind everything
 * (a tail, hair falling at the back; `behindHead` turns with the head), the body (legs, torso, clothes, bag), the head
 * with its face, and how the arms are dressed (their pose comes from the engine).
 */
export type KidDesign = Readonly<{
  measures: KidMeasures;
  arms: ArmStyle;
  behind: (look: KidLook) => Art;
  behindHead: (look: KidLook) => Art;
  body: (look: KidLook) => Art;
  head: (look: KidLook) => Art;
}>;

/** A secondary motion: a swing of `degrees` at `hertz`, its phase fixed by `phase` (no randomness: nothing flickers). */
export const swing = (look: KidLook, motion: Readonly<{ degrees: number; hertz: number; phase: number }>): number =>
  motion.degrees * (0.45 + 0.55 * look.lively) * Math.sin(2 * Math.PI * motion.hertz * look.seconds + motion.phase);
