import type { FC } from 'react';
import { PAPER, type CrayonStrength } from '../../../domain/drawing/Crayon.ts';

type FilterProps = Readonly<{ id: string; seed: number; strength: CrayonStrength; opaque?: boolean }>;

// The alpha that keeps the wax: fine grain plus short dashes along the stroke, thresholded (more tooth, more holes).
const toothMatrix = ({ toothSharpness, tooth }: CrayonStrength): string =>
  `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -${toothSharpness} ${(toothSharpness * (0.5 + (0.5 - tooth) * 0.42) + 0.5).toFixed(3)}`;

// The holes in the wax: the paper grain and the dashes, thresholded into the alpha the layer keeps.
const Tooth: FC<Readonly<{ seed: number; strength: CrayonStrength }>> = ({ seed, strength }) => (
  <>
    <feTurbulence type="fractalNoise" baseFrequency={strength.toothFrequency} numOctaves={2} seed={seed + 17} result="grain" />
    <feTurbulence type="fractalNoise" baseFrequency={strength.dashFrequency} numOctaves={2} seed={seed + 29} result="dash" />
    <feComposite in="grain" in2="dash" operator="arithmetic" k1={0} k2={0.45} k3={0.55} k4={0} result="holes" />
    <feColorMatrix in="holes" type="matrix" values={toothMatrix(strength)} result="toothMask" />
    <feComposite in="wobbled" in2="toothMask" operator="in" result="toothed" />
  </>
);

// Darker and lighter streaks of colour along the hatching (the long axis of the streak noise).
const Streaks: FC<Readonly<{ seed: number; strength: CrayonStrength }>> = ({ seed, strength }) => (
  <>
    <feTurbulence type="fractalNoise" baseFrequency={strength.streakFrequency} numOctaves={2} seed={seed + 41} result="streakNoise" />
    <feColorMatrix in="streakNoise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.6 -1.3" result="darkMask" />
    <feFlood floodColor="#24160e" floodOpacity={strength.streak} />
    <feComposite in2="darkMask" operator="in" result="dark" />
    <feColorMatrix in="streakNoise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 1.1" result="lightMask" />
    <feFlood floodColor="#fffaf0" floodOpacity={strength.streak * 1.4} />
    <feComposite in2="lightMask" operator="in" result="light" />
    <feMerge result="streaked"><feMergeNode in="toothed" /><feMergeNode in="dark" /><feMergeNode in="light" /></feMerge>
    <feComposite in="streaked" in2="toothed" operator="in" result="crayon" />
  </>
);

// Paper under the wax, so the holes show paper rather than what is behind (a character over the scenery).
const PaperUnder: FC = () => (
  <>
    <feFlood floodColor={PAPER} />
    <feComposite in2="wobbled" operator="in" result="under" />
    <feMerge><feMergeNode in="under" /><feMergeNode in="crayon" /></feMerge>
  </>
);

/**
 * The wax crayon filter of the approved art: the edges bent by hand (`wobble`), the paper tooth showing through, colour
 * streaks along the hatching; `opaque` puts paper under the holes. The same `seed` gives the same texture every frame.
 */
export const CrayonFilter: FC<FilterProps> = ({ id, seed, strength, opaque = false }) => (
  <filter id={id} x="-4%" y="-4%" width="108%" height="108%" colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency={strength.wobbleFrequency} numOctaves={2} seed={seed} result="wobble" />
    <feDisplacementMap in="SourceGraphic" in2="wobble" scale={strength.wobble * 2} xChannelSelector="R" yChannelSelector="G" result="wobbled" />
    <Tooth seed={seed} strength={strength} />
    <Streaks seed={seed} strength={strength} />
    {opaque && <PaperUnder />}
  </filter>
);
