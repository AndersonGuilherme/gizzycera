import { LIGHT_DARKNESS, LIGHT_LIMITS } from '../safety/ElementMotion.ts';
import type { StageLight } from '../script/StageElements.ts';
import { MoveTiming } from './MoveTiming.ts';

/** The light going from `from` to `to`, `since` seconds ago. */
export type LightChange = Readonly<{ from: StageLight; to: StageLight; since: number }>;

/** How dark the night overlay is: each light has a level, and a change eases between two of them. */
export class LightLevel {
  static darknessOf(light: StageLight): number {
    return LIGHT_DARKNESS[light];
  }

  static darknessAt(change: LightChange): number {
    return LightLevel.between(LightLevel.darknessOf(change.from), LightLevel.darknessOf(change.to), change.since);
  }

  /** The darkness `since` seconds into a change from `from` to `to` (levels, so a change can start mid-ramp). */
  static between(from: number, to: number, since: number): number {
    return from + (to - from) * MoveTiming.progressAt('smooth', since / LIGHT_LIMITS.rampSeconds);
  }
}
