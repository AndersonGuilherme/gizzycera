import type { MotionMode } from '../camera/MotionMode.ts';
import type { MotionMoment } from './PropMotions.ts';
import type { PlacedProp, StageView } from './StageView.ts';
import { WindSway } from './WindSway.ts';
import { SeededNoise } from '../values/SeededNoise.ts';
import { Fps } from '../values/Time.ts';

const FPS = Fps.DEFAULT.value();

/** The wind of a frame, and what a prop's motions read of it. */
type Air = Pick<StageView, 'wind' | 'blowing'>;
type Look = Pick<PlacedProp, 'id' | 'open' | 'lit' | 'moving' | 'travelSeconds'>;

/** The run's clock (frames from the run start) and the project's motion mode. */
export type StageClock = Readonly<{ frame: number; mode: MotionMode }>;

/** Each prop sways out of step with the next: its phase comes from its id. */
export const phaseOf = (id: string): number => SeededNoise.for(id).fraction(0) * 2 * Math.PI;

/** The wind's lean now in degrees (positive leans right); `view.wind` already carries the gentle share. */
export const windAngleAt = (view: Pick<StageView, 'wind'>, seconds: number, phase: number): number => WindSway.of(view.wind, 'standard').angleAt(seconds, phase);

/** One frame of a placed prop's life, as `PropMotions.posesOf` takes it: the wind's lean, strength and clock, and its own. */
export function propMoment(view: Air, prop: Look, clock: StageClock): MotionMoment {
  const seconds = clock.frame / FPS;
  const phase = phaseOf(prop.id);
  const wind = { windAngle: windAngleAt(view, seconds, phase), windStrength: view.blowing.strength, windSeconds: view.blowing.seconds };
  return { seconds, phase, ...wind, open: prop.open, lit: prop.lit, moving: prop.moving, mode: clock.mode, travelSeconds: prop.travelSeconds };
}

// The scenery starts its sway at its fullest lean, a quarter turn ahead of a prop with phase 0.
const SCENERY_PHASE = Math.PI / 2;

/** Degrees the wind leans the scenery (trees) now; 0 when calm. */
export const scenerySway = (view: Pick<StageView, 'wind'>, clock: StageClock): number => windAngleAt(view, clock.frame / FPS, SCENERY_PHASE);
