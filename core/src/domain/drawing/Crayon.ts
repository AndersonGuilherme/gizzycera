import { SeededNoise } from '../values/SeededNoise.ts';

/** The dark-brown crayon outline (the chalk line's colour in the crayon drawing). */
export const INK = '#4a2a1e';
/** The warm cream paper under a crayon drawing. */
export const PAPER = '#fbf3e6';
/** The soft purple crayon of a ground shadow. */
export const SHADOW = '#b89fd8';

/**
 * How hard the crayon works a layer: `wobble` (px) bends its edges by hand, `tooth` (0 to 1) is how much paper shows
 * through the wax, `streak` how strongly the colour varies along the hatching, which runs at `angle` degrees. The
 * frequencies are SVG `baseFrequency` values.
 */
export type CrayonStrength = Readonly<{
  wobble: number; wobbleFrequency: number; tooth: number; toothSharpness: number; toothFrequency: number;
  dashFrequency: string; streak: number; streakFrequency: string; angle: number;
}>;

/**
 * The approved strengths (`~/giz/galeria/gizzera`): a character's, the sky's and the ground's (the back layer and the
 * rest of the scenery: nearly flat hatching with few holes, so the sky does not read as rain) and a ground shadow's.
 */
export const CRAYON_STRENGTH = {
  character: { wobble: 3, wobbleFrequency: 0.02, tooth: 0.25, toothSharpness: 9, toothFrequency: 0.85, dashFrequency: '0.06 0.7', streak: 0.17, streakFrequency: '0.012 0.35', angle: -58 },
  sky: { wobble: 4.5, wobbleFrequency: 0.01, tooth: 0.07, toothSharpness: 8, toothFrequency: 0.8, dashFrequency: '0.22 0.4', streak: 0.055, streakFrequency: '0.03 0.1', angle: -8 },
  background: { wobble: 4.5, wobbleFrequency: 0.01, tooth: 0.09, toothSharpness: 8, toothFrequency: 0.8, dashFrequency: '0.2 0.45', streak: 0.07, streakFrequency: '0.03 0.13', angle: -14 },
  shadow: { wobble: 6, wobbleFrequency: 0.02, tooth: 0.42, toothSharpness: 6, toothFrequency: 0.6, dashFrequency: '0.05 0.5', streak: 0.2, streakFrequency: '0.01 0.3', angle: -58 },
} as const satisfies Readonly<Record<string, CrayonStrength>>;

export type CrayonKind = keyof typeof CRAYON_STRENGTH;

const SEEDS = 9999;

/** The noise seed of a layer or a character (1 to 9999): fixed by its name, so nothing changes from frame to frame. */
export const crayonSeed = (name: string): number => 1 + Math.floor(SeededNoise.for(`crayon/${name}`).fraction(0) * SEEDS);
