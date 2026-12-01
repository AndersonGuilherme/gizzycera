import type { FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PAPER, type CrayonStrength } from '../../../domain/drawing/Crayon.ts';
import { useBakedUrl } from './BakedDrawing.tsx';

/** The side of a texture tile (px): its noise is made to repeat seamlessly at this size. */
export const TILE = 512;

// Where the paper shows through the wax: the grain and the dashes, thresholded (the live filter's tooth, inverted).
const holesMatrix = ({ toothSharpness, tooth }: CrayonStrength): string =>
  `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${toothSharpness} ${(1 - (toothSharpness * (0.5 + (0.5 - tooth) * 0.42) + 0.5)).toFixed(3)}`;

// The paper specks, then the darker and lighter colour streaks, all as one see-through tile.
const TextureFilter: FC<Readonly<{ strength: CrayonStrength }>> = ({ strength }) => (
  <filter id="tile" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency={strength.toothFrequency} numOctaves={2} seed={20} stitchTiles="stitch" result="grain" />
    <feTurbulence type="fractalNoise" baseFrequency={strength.dashFrequency} numOctaves={2} seed={32} stitchTiles="stitch" result="dash" />
    <feComposite in="grain" in2="dash" operator="arithmetic" k1={0} k2={0.45} k3={0.55} k4={0} result="noise" />
    <feColorMatrix in="noise" type="matrix" values={holesMatrix(strength)} result="holeMask" />
    <feFlood floodColor={PAPER} /><feComposite in2="holeMask" operator="in" result="holes" />
    <feTurbulence type="fractalNoise" baseFrequency={strength.streakFrequency} numOctaves={2} seed={44} stitchTiles="stitch" result="streaks" />
    <feColorMatrix in="streaks" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.6 -1.3" result="darkMask" />
    <feFlood floodColor="#24160e" floodOpacity={strength.streak} /><feComposite in2="darkMask" operator="in" result="dark" />
    <feColorMatrix in="streaks" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 1.1" result="lightMask" />
    <feFlood floodColor="#fffaf0" floodOpacity={strength.streak * 1.4} /><feComposite in2="lightMask" operator="in" result="light" />
    <feMerge><feMergeNode in="dark" /><feMergeNode in="light" /><feMergeNode in="holes" /></feMerge>
  </filter>
);

const TextureTile: FC<Readonly<{ strength: CrayonStrength }>> = ({ strength }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={TILE} height={TILE}>
    <TextureFilter strength={strength} />
    <rect width={TILE} height={TILE} filter="url(#tile)" />
  </svg>
);

const SIZE = { width: TILE, height: TILE, scale: 1 };

/**
 * The crayon texture of a strength as one see-through tile (paper specks and colour streaks), made once per render
 * tab; laid over a figure it reads as wax on paper without any filter running per frame. Undefined until it is ready.
 */
export const useCrayonTexture = (name: string, strength: CrayonStrength): string | undefined =>
  useBakedUrl(`texture/${name}`, () => renderToStaticMarkup(<TextureTile strength={strength} />), SIZE);
