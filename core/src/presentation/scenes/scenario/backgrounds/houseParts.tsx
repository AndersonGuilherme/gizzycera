import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Glow } from './parts.tsx';
import type { ColorsOf } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'medieval-house'>;
type Props = Readonly<{ colors: Colors }>;

// The furniture of the medieval house, drawn in units standing on (0, 0) (the window on its center).

/** A small deep-set window with one shutter open, its daylight on the whitewash. */
export const Window: FC<Props> = ({ colors }) => (
  <g>
    <Glow id="house-window-glow" x={0} y={0} radius={300} color={colors.light} opacity={0.55} />
    <ChalkShape path="M -78 70 V -40 Q 0 -128 78 -40 V 70 Z" fill={colors.stoneShade} chalk={{ seed: 'house-window', width: 5 }} />
    <path d="M -56 58 V -36 Q 0 -100 56 -36 V 58 Z" fill={colors.light} />
    <path d="M -56 -6 H 56 M 0 -86 V 58" stroke={colors.wood} strokeWidth={8} />
    <ChalkShape path="M 82 -40 L 130 -60 V 86 L 82 70 Z" fill={colors.woodTop} chalk={{ seed: 'house-shutter', width: 4 }} />
    <path d="M 92 -20 L 122 -32 M 92 40 L 122 44" stroke={colors.wood} strokeWidth={6} />
    <ChalkBox x={-96} y={68} width={192} height={18} fill={colors.wood} chalk={{ seed: 'house-sill', width: 4 }} />
  </g>
);

/** A shelf with bowls and a pot, and two bunches of herbs drying under it. */
export const Shelf: FC<Props> = ({ colors }) => (
  <g>
    <path d="M -100 -60 Q -90 -10 -96 10 M 96 -60 Q 106 -10 98 14 M -50 -60 Q -40 -20 -46 0" stroke={colors.herbs} strokeWidth={14} strokeLinecap="round" fill="none" />
    <ChalkBox x={-140} y={-80} width={280} height={18} fill={colors.wood} chalk={{ seed: 'house-shelf', width: 4 }} />
    <path d="M -120 -62 L -100 -40 M 120 -62 L 100 -40" stroke={colors.wood} strokeWidth={8} />
    <path d="M -116 -80 Q -112 -112 -80 -112 H -60 Q -30 -112 -28 -80 Z M 70 -80 Q 60 -96 76 -100 Q 76 -140 96 -150 Q 116 -140 116 -100 Q 132 -96 122 -80 Z" fill={colors.clay} />
    <path d="M -14 -80 Q -14 -104 20 -104 Q 54 -104 54 -80 Z" fill={colors.stone} />
    <path d="M -20 -104 H 60" stroke={colors.stoneShade} strokeWidth={5} />
  </g>
);

// A small fire on the hearth: logs, flames and their light.
const Fire: FC<Props> = ({ colors }) => (
  <g>
    <Glow id="house-fire-glow" x={0} y={-60} radius={240} color={colors.flame} opacity={0.5} />
    <path d="M -60 -12 L 50 -30 M -44 -32 L 62 -12" stroke={colors.wood} strokeWidth={14} strokeLinecap="round" />
    <path d="M -38 -26 Q -50 -70 -16 -100 Q -14 -70 2 -76 Q 0 -120 30 -136 Q 26 -96 44 -80 Q 58 -54 36 -26 Z" fill={colors.flame} />
    <path d="M -16 -28 Q -20 -56 2 -70 Q 4 -52 16 -50 Q 28 -40 18 -28 Z" fill={colors.flameCore} />
  </g>
);

/** A stone hearth under its hood, a small fire and a pot hanging over it. */
export const Hearth: FC<Props> = ({ colors }) => (
  <g>
    <ChalkShape path="M -160 0 V -230 L -100 -300 V -620 H 100 V -300 L 160 -230 V 0 Z" fill={colors.stone} chalk={{ seed: 'house-hearth', width: 5 }} />
    <path d="M -160 -230 H 160 M -100 -300 H 100 M -100 -380 H 100 M -100 -460 H 100 M -100 -540 H 100 M -20 -300 V -380 M 40 -380 V -460 M -40 -460 V -540" stroke={colors.stoneShade} strokeWidth={4} opacity={0.6} />
    <path d="M -118 0 V -140 Q 0 -210 118 -140 V 0 Z" fill={colors.hearth} />
    <Fire colors={colors} />
    <path d="M 0 -180 V -118" stroke={colors.iron} strokeWidth={4} />
    <ChalkShape path="M -40 -118 H 40 Q 44 -70 0 -66 Q -44 -70 -40 -118 Z" fill={colors.iron} chalk={{ seed: 'house-pot', width: 3 }} />
  </g>
);

/** The table with bread, a bowl and a candle, a bench in front of it. */
export const Table: FC<Props> = ({ colors }) => (
  <g>
    <path d="M -150 -150 V 0 M 150 -150 V 0 M -150 -50 H 150" stroke={colors.wood} strokeWidth={16} />
    <ChalkShape path="M -175 -175 H 175 L 186 -150 H -186 Z" fill={colors.woodTop} chalk={{ seed: 'house-table', width: 4 }} />
    <path d="M -130 -175 Q -126 -210 -80 -210 Q -40 -210 -40 -175 Z" fill={colors.woodTop} stroke={colors.wood} strokeWidth={4} />
    <path d="M -10 -175 Q 10 -200 50 -198 Q 80 -196 82 -175 Z" fill={colors.clay} />
    <ChalkBox x={118} y={-222} width={16} height={47} fill={colors.wall} chalk={{ seed: 'house-candle', width: 2 }} />
    <path d="M 126 -224 Q 118 -238 126 -250 Q 134 -238 126 -224 Z" fill={colors.flame} />
    <path d="M -120 -60 V 30 M 120 -60 V 30" stroke={colors.wood} strokeWidth={14} />
    <ChalkBox x={-150} y={-74} width={300} height={22} fill={colors.woodTop} chalk={{ seed: 'house-bench', width: 4 }} />
  </g>
);

/** The clean water corner: a jug and a basin of water on a stool; its inner side on +x. */
export const WaterCorner: FC<Props> = ({ colors }) => (
  <g transform="translate(50 0)">
    <path d="M 0 -150 V 0 M 150 -150 V 0" stroke={colors.wood} strokeWidth={18} />
    <ChalkBox x={-30} y={-170} width={210} height={26} fill={colors.woodTop} chalk={{ seed: 'house-stool', width: 5 }} />
    <ChalkShape path="M 70 -170 Q 66 -196 110 -200 Q 154 -196 150 -170 Z" fill={colors.stone} chalk={{ seed: 'house-basin', width: 4 }} />
    <ellipse cx={110} cy={-198} rx={36} ry={7} fill={colors.water} />
    <ChalkShape path="M -4 -170 Q -40 -230 0 -270 L -8 -310 H 40 L 34 -270 Q 72 -230 40 -170 Z" fill={colors.clay} chalk={{ seed: 'house-jug', width: 4 }} />
    <path d="M 38 -296 Q 74 -290 52 -236" stroke={colors.clay} strokeWidth={10} fill="none" />
    <ellipse cx={16} cy={-308} rx={22} ry={6} fill={colors.water} />
  </g>
);

/** The waste corner: a slop bucket with its lid ajar and an old broom; its inner side on +x. */
export const WasteCorner: FC<Props> = ({ colors }) => (
  <g transform="translate(40 0)">
    <path d="M 150 -300 L 70 -40" stroke={colors.woodTop} strokeWidth={12} strokeLinecap="round" />
    <ChalkShape path="M 40 -60 L 104 -60 L 120 0 L 24 0 Z" fill={colors.herbs} chalk={{ seed: 'house-broom', width: 4 }} />
    <ChalkShape path="M -20 -190 H 150 L 132 0 H -2 Z" fill={colors.wood} chalk={{ seed: 'house-slops', width: 5 }} />
    <path d="M -14 -130 H 144 M -6 -50 H 138" stroke={colors.iron} strokeWidth={10} />
    <ChalkShape path="M -30 -196 L 140 -218 L 144 -200 L -26 -180 Z" fill={colors.woodTop} chalk={{ seed: 'house-lid', width: 4 }} />
    <ChalkDisc x={56} y={-214} radius={10} fill={colors.wood} chalk={{ seed: 'house-knob', width: 2 }} />
  </g>
);
