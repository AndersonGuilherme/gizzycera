import type { FC } from 'react';
import { ChalkShape } from './parts.tsx';
import { spread } from './sceneryParts.tsx';
import type { BOLOGNA_PALETTES } from '../../../../domain/scenario/palettes/bolognaPalettes.ts';

type PalaceColors = Pick<(typeof BOLOGNA_PALETTES)['bologna-square'], 'palaceBrick' | 'palaceShade' | 'palaceTrim' | 'palaceOpening'>;
type Tones = Readonly<Record<keyof PalaceColors, string>>;

const BRICKWORK = spread(14, -238, -17).map((y, row) => {
  const joints = spread(9, -248 + 18 * (row % 2), 224 + 18 * (row % 2));
  return `M -266 ${y} H 270 ${joints.map((x) => `M ${x} ${y} v 11`).join(' ')}`;
}).join(' ');
const SLITS = [-208, -145, -80, 58, 121, 185, 232];
const MERLONS = [[-266, 31], [-210, 43], [-133, 33], [-68, 55], [28, 36], [101, 48], [181, 29], [239, 31]] as const;
const PORTAL = 'M -45 0 V -63 Q -45 -99 -4 -123 Q 37 -99 37 -63 V 0 Z';

const Openings: FC<Readonly<{ colors: Tones }>> = ({ colors }) => (
  <>
    <path d={PORTAL} fill={colors.palaceTrim} stroke={colors.palaceShade} strokeWidth={4} />
    <path d="M -34 0 V -61 Q -34 -90 -4 -108 Q 26 -90 26 -61 V 0 Z" fill={colors.palaceOpening} />
    {SLITS.map((x) => <path key={x} d={`M ${x - 8} -150 v -25 l 8 -13 8 13 v 25 Z`} fill={colors.palaceOpening} />)}
    <path d="M -179 -63 v -20 q 16 -28 32 0 v 20 Z M 138 -72 v -20 q 16 -28 32 0 v 20 Z" fill={colors.palaceOpening} />
    <path d="M -220 -146 h 48 m 18 0 h 30 m 28 0 h 32 m 106 0 h 32 m 31 0 h 32 m 32 0 h 33 m 17 0 h 25" stroke={colors.palaceTrim} strokeWidth={3} opacity={0.68} />
  </>
);

/** The invented palace, at (0, 0) on the ground. Shared by the square and windows that face it. */
export const BolognaPalace: FC<Readonly<{ colors: Tones }>> = ({ colors }) => (
  <g>
    <ChalkShape path="M -318 -29 V -214 L -266 -251 V 0 Z" fill={colors.palaceShade} chalk={{ seed: 'palace-flank', width: 4 }} />
    <ChalkShape path="M -266 0 V -251 H 270 V 0 Z" fill={colors.palaceBrick} chalk={{ seed: 'palace-facade', width: 4 }} />
    <path d={BRICKWORK} stroke={colors.palaceShade} strokeWidth={2} opacity={0.36} fill="none" />
    <path d={MERLONS.map(([x, width]) => `M ${x} -249 v -21 l 6 -8 h ${width - 12} l 6 8 v 21 Z`).join(' ')} fill={colors.palaceBrick} />
    <path d="M -317 -213 L -266 -247 H 270 M -266 -229 H 270 M -266 -134 H 270" fill="none" stroke={colors.palaceShade} strokeWidth={5} />
    <path d="M -264 -221 H 268 M -264 -10 H 268" stroke={colors.palaceTrim} strokeWidth={4} opacity={0.8} />
    <Openings colors={colors} />
  </g>
);
