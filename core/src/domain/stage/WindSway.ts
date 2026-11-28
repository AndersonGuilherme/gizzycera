import { WIND_LIMITS } from '../safety/ElementMotion.ts';
import type { MotionMode } from '../camera/MotionMode.ts';
import { MoveTiming } from './MoveTiming.ts';

/** `side` 1 blows toward the right of the screen (wind from the left). */
export type WindNow = Readonly<{ strength: number; side: -1 | 1 }>;

/** The slow lean of things in the wind: at most 12° (6° gentle), repeating every 2 s; strength is clamped to 0..1. */
export class WindSway {
  readonly #amplitude: number;

  private constructor(amplitude: number) {
    this.#amplitude = amplitude;
  }

  static of(wind: WindNow, mode: MotionMode): WindSway {
    const share = mode === 'gentle' ? WIND_LIMITS.gentleShare : 1;
    const strength = Math.min(1, Math.max(0, wind.strength));
    return new WindSway(wind.side * strength * share * WIND_LIMITS.degrees);
  }

  /** The strength `since` seconds after it changed from `from` to `to`, eased over the ramp. */
  static rampedStrength(from: number, to: number, since: number): number {
    return from + (to - from) * MoveTiming.progressAt('smooth', since / WIND_LIMITS.rampSeconds);
  }

  /**
   * The wind blown in the `since` seconds after the strength changed from `from` to `to`: the ramped strength summed
   * over time, in seconds of full wind. Closed form of the smoothstep ramp (`∫₀ᵘ 3f² − 2f³ df = u³ − u⁴/2`). A wind-driven
   * spin turns by this, so it never jumps when the wind starts or stops; sum it over the wind's changes.
   */
  static blownSeconds(from: number, to: number, since: number): number {
    const ramp = WIND_LIMITS.rampSeconds;
    const fraction = Math.min(1, Math.max(0, since / ramp));
    const rising = ramp * (fraction ** 3 - fraction ** 4 / 2) + Math.max(0, since - ramp);
    return from * Math.max(0, since) + (to - from) * rising;
  }

  /** Degrees, positive leans right; `phase` offsets one item from the next. */
  angleAt(seconds: number, phase: number): number {
    return this.#amplitude * (0.6 + 0.4 * Math.sin(2 * Math.PI * WIND_LIMITS.swayHertz * seconds + phase));
  }
}
