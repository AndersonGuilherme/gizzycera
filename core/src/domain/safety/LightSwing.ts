import { Light } from './Light.ts';

/** How much a light that breathes or flickers may change the luminance it adds: half the WCAG general-flash change. */
export const SAFE_LUMINANCE_SWING = 0.05;

/**
 * The flash guard of a light (a glow, the light of a fire): its opacity may only swing so far around its middle that
 * the luminance it adds changes by `SAFE_LUMINANCE_SWING` at most, so no breathing or crackle ever adds up to a flash.
 * A saturated red light swings no more than that in opacity either (red flashes are not allowed).
 */
export class LightSwing {
  readonly #allowed: number;

  private constructor(allowed: number) {
    this.#allowed = allowed;
  }

  static of(color: string): LightSwing {
    const light = Light.ofHex(color);
    const byLuminance = SAFE_LUMINANCE_SWING / Math.max(light.luminance(), SAFE_LUMINANCE_SWING);
    return new LightSwing(light.isSaturatedRed() ? Math.min(byLuminance, SAFE_LUMINANCE_SWING) : byLuminance);
  }

  /** `opacity` kept within half the allowed swing of `middle` (and between 0 and 1). */
  bounded(opacity: number, middle: number): number {
    const half = this.#allowed / 2;
    return Math.max(0, Math.min(1, middle + half, Math.max(middle - half, opacity)));
  }
}
