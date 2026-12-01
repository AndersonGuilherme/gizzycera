import type { FC } from 'react';
import type { HARVEST_PALETTES } from '../../../../domain/scenario/palettes/harvestPalettes.ts';
import { ChalkShape } from './parts.tsx';

export type ShedColors = Readonly<Record<keyof (typeof HARVEST_PALETTES)['grain-shed'], string>>;
type Props = Readonly<{ colors: ShedColors }>;

const Sack: FC<Props> = ({ colors }) => (
  <>
    <ellipse cx={0} cy={-4} rx={68} ry={10} fill={colors.sackDark} opacity={0.55} />
    <ChalkShape path="M -33 -126 L -44 -149 Q -6 -143 24 -151 L 21 -125 Q 55 -93 61 -43 Q 68 -5 27 -5 H -22 Q -68 -4 -61 -38 Q -57 -90 -33 -126 Z" fill={colors.burlap} chalk={{ seed: 'shed-sack', width: 3.5, color: colors.sackDark }} />
    <path d="M -33 -126 Q -9 -119 21 -125 M 17 -125 Q 27 -109 19 -93 M -24 -104 Q -44 -64 -43 -40 M 50 -55 Q 61 -18 25 -13" fill="none" stroke={colors.sackDark} strokeWidth={4} strokeLinecap="round" />
  </>
);

const Kernels: FC<Props> = ({ colors }) => (
  <g fill={colors.kernel} opacity={0.76}>
    {Array.from({ length: 35 }, (_empty, index) => {
      const y = -8 - ((index * 13) % 52);
      const x = (((index * 23) % 71) - 35) * (1 + (60 + y) / 26);
      return <ellipse key={index} cx={x} cy={y} rx={3.6} ry={1.5} transform={`rotate(${index * 36} ${x} ${y})`} />;
    })}
  </g>
);

export const StoreSacks: FC<Props> = ({ colors }) => (
  <>
    <g transform="translate(-49 -24) scale(0.85) rotate(-10)"><Sack colors={colors} /></g>
    <g transform="translate(34 -1) rotate(7)"><Sack colors={colors} /></g>
    <g transform="translate(-60 18) scale(0.72)"><Sack colors={colors} /></g>
  </>
);

export const GrainHeap: FC<Props> = ({ colors }) => (
  <>
    <ChalkShape path="M -138 1 Q -126 -13 -101 -20 Q -66 -26 -42 -49 Q -15 -76 10 -69 Q 42 -66 63 -41 Q 86 -21 121 -12 Q 140 -4 132 4 Q 0 31 -138 1 Z" fill={colors.grain} chalk={{ seed: 'shed-grain', width: 3.3, color: colors.kernel }} />
    <Kernels colors={colors} />
    <path d="M -119 -3 Q -74 -9 -53 -21 M 23 -53 Q 47 -43 71 -24 M -21 -43 Q -2 -56 9 -57" fill="none" stroke={colors.burlap} strokeWidth={3.5} strokeLinecap="round" />
  </>
);

/** Tools hung on two pegs: a wooden rake and a sickle with its wooden handle; hung from (0, 0). */
export const HungTools: FC<Props> = ({ colors }) => (
  <>
    <path d="M -60 0 h 14 M 40 0 h 14" stroke={colors.beam} strokeWidth={8} strokeLinecap="round" />
    <path d="M -53 0 V 230 M -90 230 H -16" stroke={colors.timber} strokeWidth={8} strokeLinecap="round" />
    <path d="M -84 230 v 22 M -68 230 v 22 M -52 230 v 22 M -36 230 v 22 M -20 230 v 22" stroke={colors.timber} strokeWidth={5} strokeLinecap="round" />
    <path d="M 47 0 V 70" stroke={colors.timber} strokeWidth={9} strokeLinecap="round" />
    <path d="M 47 70 Q 110 66 104 128 Q 92 92 47 84 Z" fill={colors.kernel} stroke={colors.seam} strokeWidth={3} />
  </>
);

/** A ladder leaning on the wall up to the loft, standing on (0, 0). */
export const Ladder: FC<Props> = ({ colors }) => (
  <>
    <path d="M -40 0 L -10 -420 M 40 0 L 70 -420" stroke={colors.timber} strokeWidth={10} strokeLinecap="round" />
    <path d={[0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map((share) => `M ${-40 + 30 * share} ${-420 * share} H ${40 + 30 * share}`).join(' ')} stroke={colors.beam} strokeWidth={7} />
  </>
);
