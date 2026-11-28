import { HexColor } from '../values/HexColor.ts';

export type Rgb = readonly [number, number, number];

// sRGB to linear light, then the WCAG weights; the CIE 1976 u′v′ of the D65 white point stands in for black.
const channel = (value: number): number => {
  const fraction = value / 255;
  return fraction <= 0.04045 ? fraction / 12.92 : ((fraction + 0.055) / 1.055) ** 2.4;
};
const WEIGHTS = [0.2126, 0.7152, 0.0722] as const;
const TO_XYZ = [
  [0.4124, 0.3576, 0.1805],
  [0.2126, 0.7152, 0.0722],
  [0.0193, 0.1192, 0.9505],
] as const;
const WHITE_POINT = { across: 0.1978, up: 0.4683 } as const;
const SATURATED_RED = 0.8;

/** u′ (`across`) and v′ (`up`) of the CIE 1976 UCS diagram. */
type Chroma = Readonly<{ across: number; up: number }>;

function chromaOf(linear: readonly number[]): Chroma {
  const [x, y, depth] = TO_XYZ.map((row) => row.reduce((sum, weight, index) => sum + weight * linear[index]!, 0)) as [number, number, number];
  const divisor = x + 15 * y + 3 * depth;
  if (divisor === 0) return WHITE_POINT;
  return { across: (4 * x) / divisor, up: (9 * y) / divisor };
}

/** A colour as light: its WCAG relative luminance, whether it is a saturated red and its chromaticity. */
export class Light {
  readonly #rgb: Rgb;
  readonly #linear: readonly number[];

  private constructor(rgb: Rgb) {
    this.#rgb = rgb;
    this.#linear = rgb.map(channel);
  }

  /** Channels from 0 to 255 (sRGB). */
  static of(rgb: Rgb): Light {
    return new Light(rgb);
  }

  static ofHex(text: string): Light {
    const channels = HexColor.of(text).css().slice(1).match(/../g) ?? [];
    const [red = 0, green = 0, blue = 0] = channels.map((pair) => Number.parseInt(pair, 16));
    return new Light([red, green, blue]);
  }

  /** From 0 (black) to 1 (white). */
  luminance(): number {
    return WEIGHTS.reduce((sum, weight, index) => sum + weight * this.#linear[index]!, 0);
  }

  /** WCAG: R/(R + G + B) of 0.8 or more. */
  isSaturatedRed(): boolean {
    const [red, green, blue] = this.#rgb;
    const total = red + green + blue;
    return total > 0 && red / total >= SATURATED_RED;
  }

  /** The distance between two chromaticities in the CIE 1976 UCS diagram (u′v′). */
  chromaDistance(other: Light): number {
    const mine = chromaOf(this.#linear);
    const theirs = chromaOf(other.#linear);
    return Math.hypot(mine.across - theirs.across, mine.up - theirs.up);
  }
}
