import { PAPER, type CrayonStrength } from '../../../domain/drawing/Crayon.ts';
import { useBakedUrl } from './BakedDrawing.tsx';

/** The side of a texture tile (px): its noise is made to repeat seamlessly at this size. */
export const TILE = 512;

const noise = (frequency: number | string, seed: number, result: string): string =>
  `<feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="2" seed="${seed}" stitchTiles="stitch" result="${result}"/>`;
type Step = Readonly<{ input: string; result: string }>;
const alphaOf = ({ input, result }: Step, scale: number, offset: number): string =>
  `<feColorMatrix in="${input}" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${scale} ${offset}" result="${result}"/>`;
const painted = ({ input, result }: Step, color: string, opacity: number): string =>
  `<feFlood flood-color="${color}" flood-opacity="${opacity}"/><feComposite in2="${input}" operator="in" result="${result}"/>`;

// Where the paper shows through the wax: the grain and the dashes thresholded (the live filter's tooth, inverted).
function holes(strength: CrayonStrength): string {
  const { toothSharpness, tooth } = strength;
  const keep = toothSharpness * (0.5 + (0.5 - tooth) * 0.42) + 0.5;
  return noise(strength.toothFrequency, 20, 'grain') + noise(strength.dashFrequency, 32, 'dash')
    + '<feComposite in="grain" in2="dash" operator="arithmetic" k1="0" k2="0.45" k3="0.55" k4="0" result="noise"/>'
    + alphaOf({ input: 'noise', result: 'holeMask' }, toothSharpness, 1 - keep) + painted({ input: 'holeMask', result: 'holes' }, PAPER, 1);
}

// The darker and lighter colour streaks along the hatching.
const streaks = (strength: CrayonStrength): string =>
  noise(strength.streakFrequency, 44, 'streakNoise')
  + alphaOf({ input: 'streakNoise', result: 'darkMask' }, 2.6, -1.3) + painted({ input: 'darkMask', result: 'dark' }, '#24160e', strength.streak)
  + alphaOf({ input: 'streakNoise', result: 'lightMask' }, -2.6, 1.1) + painted({ input: 'lightMask', result: 'light' }, '#fffaf0', strength.streak * 1.4);

/** The tile's SVG: the colour streaks and the paper specks over them, see-through everywhere else. */
export function textureTile(strength: CrayonStrength): string {
  const merge = '<feMerge><feMergeNode in="dark"/><feMergeNode in="light"/><feMergeNode in="holes"/></feMerge>';
  const filter = `<filter id="tile" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${holes(strength)}${streaks(strength)}${merge}</filter>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}">${filter}<rect width="${TILE}" height="${TILE}" filter="url(#tile)"/></svg>`;
}

const SIZE = { width: TILE, height: TILE, scale: 1 };

/**
 * The crayon texture of a strength as one see-through tile (paper specks and colour streaks), made once per render
 * tab; laid over a figure it reads as wax on paper without any filter running per frame. Undefined until it is ready.
 */
export const useCrayonTexture = (name: string, strength: CrayonStrength): string | undefined =>
  useBakedUrl(`texture/${name}`, () => textureTile(strength), SIZE);
