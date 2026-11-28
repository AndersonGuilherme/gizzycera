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
    const from = LightLevel.darknessOf(change.from);
    const eased = MoveTiming.progressAt('smooth', change.since / LIGHT_LIMITS.rampSeconds);
    return from + (LightLevel.darknessOf(change.to) - from) * eased;
  }
}
