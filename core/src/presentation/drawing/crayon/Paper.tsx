import type { FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AbsoluteFill } from 'remotion';
import { BakedDrawing } from './BakedDrawing.tsx';
import { PAPER } from '../../../domain/drawing/Crayon.ts';

const FIBRE = 'gizzycera-paper';

// Fine specks and long faint fibres over the paper colour.
const PaperFilter: FC = () => (
  <filter id={FIBRE} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency={0.9} numOctaves={3} seed={5} result="noise" />
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.62  0 0 0 0 0.53  0 0 0 0 0.42  0 0 0 0.7 -0.36" result="speck" />
    <feTurbulence type="fractalNoise" baseFrequency="0.004 0.03" numOctaves={2} seed={9} result="fibreNoise" />
    <feColorMatrix in="fibreNoise" type="matrix" values="0 0 0 0 0.7  0 0 0 0 0.6  0 0 0 0 0.45  0 0 0 0.07 -0.025" result="fibre" />
    <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="fibre" /><feMergeNode in="speck" /></feMerge>
  </filter>
);

type Size = Readonly<{ width: number; height: number }>;

// The paper as a standalone SVG of the frame's size.
const PaperSvg: FC<Size> = ({ width, height }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height}>
    <defs>
      <PaperFilter />
      <radialGradient id={`${FIBRE}-vignette`} cx="50%" cy="45%" r="75%">
        <stop offset="70%" stopColor="#a0794a" stopOpacity={0} />
        <stop offset="100%" stopColor="#a0794a" stopOpacity={0.16} />
      </radialGradient>
    </defs>
    <rect width={width} height={height} fill={PAPER} filter={`url(#${FIBRE})`} />
    <rect width={width} height={height} fill={`url(#${FIBRE}-vignette)`} />
  </svg>
);

/** The warm cream paper of a crayon video, with its fibres and a faint vignette, under the whole frame (baked once). */
export const Paper: FC<Size> = ({ width, height }) => (
  <AbsoluteFill>
    <BakedDrawing cacheKey={`paper/${width}x${height}`} markup={() => renderToStaticMarkup(<PaperSvg width={width} height={height} />)} size={{ width, height, scale: 1 }} style={{ position: 'absolute', left: 0, top: 0 }}>
      <PaperSvg width={width} height={height} />
    </BakedDrawing>
  </AbsoluteFill>
);
