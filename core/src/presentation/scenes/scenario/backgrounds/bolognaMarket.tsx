import type { FC } from 'react';
import { ChalkBox, ChalkShape } from './parts.tsx';
import { spread } from './sceneryParts.tsx';
import type { ColorsOf } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'bologna-street'>;

// The street furniture of the Bologna market, drawn in units standing on (0, 0): the public well, a stall with its
// striped cloth awning and a basket of produce for the front corners.

/** A round stone well with a little tiled roof on two posts, a bucket hanging from the beam and one on the rim. */
export const Well: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M -78 -100 V -300 M 78 -100 V -300 M -84 -262 H 84" stroke={colors.timber} strokeWidth={12} />
    <ChalkShape path="M -120 -290 L 0 -350 L 120 -290 Z" fill={colors.roof} chalk={{ seed: 'bologna-well-roof', width: 4 }} />
    <path d="M -96 -304 L 0 -340 M 0 -340 L 96 -304" stroke={colors.towerShade} strokeWidth={5} opacity={0.6} />
    <path d="M 0 -262 V -170" stroke={colors.timber} strokeWidth={3} />
    <ChalkShape path="M -18 -172 H 18 L 14 -140 H -14 Z" fill={colors.timber} chalk={{ seed: 'bologna-well-bucket', width: 3 }} />
    <ChalkShape path="M -104 0 V -104 Q 0 -128 104 -104 V 0 Q 0 22 -104 0 Z" fill={colors.stone} chalk={{ seed: 'bologna-well', width: 5 }} />
    <ellipse cx={0} cy={-106} rx={98} ry={18} fill={colors.stoneShade} />
    <ellipse cx={0} cy={-103} rx={78} ry={11} fill={colors.water} />
    <path d="M -104 -70 Q 0 -48 104 -70 M -104 -36 Q 0 -14 104 -36 M -52 -112 V -62 M 40 -112 V -60 M -10 -62 V -24 M 70 -64 V -28 M -70 -30 V 4" stroke={colors.stoneShade} strokeWidth={4} fill="none" />
    <ChalkShape path="M 66 -150 H 104 L 99 -112 H 71 Z" fill={colors.timber} chalk={{ seed: 'bologna-rim-bucket', width: 3 }} />
    <path d="M 68 -150 Q 85 -176 102 -150" stroke={colors.mortar} strokeWidth={3} fill="none" />
  </g>
);

// The scalloped front edge of the awning, from `left` to `right` at `y`.
const scallops = (left: number, right: number, y: number) => spread(6, left, right - (right - left) / 6)
  .map((x) => `Q ${x + (right - left) / 12} ${y + 26} ${x + (right - left) / 6} ${y}`).join(' ');

// Round fruit and greens heaped on the counter.
const PRODUCE = [[-92, -150], [-66, -156], [-40, -150], [-14, -158], [12, -150], [38, -156], [64, -150], [90, -156]] as const;

// Every other band of the awning, from its top edge (220 units wide) to its front edge (300 units wide).
const STRIPES = [-110, -36.7, 36.7].map((x) => `M ${x} -370 L ${x * 150 / 110} -306 H ${(x + 36.7) * 150 / 110} L ${x + 36.7} -370 Z`).join(' ');

/** A market stall: counter with fruit and greens, crates below, a striped cloth awning on two poles. */
export const Stall: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M -118 0 V -320 M 118 0 V -320" stroke={colors.timber} strokeWidth={12} />
    {PRODUCE.map(([x, y], index) => <circle key={x} cx={x} cy={y} r={15} fill={index % 3 ? colors.produce : colors.greens} />)}
    <ChalkBox x={-130} y={-140} width={260} height={70} fill={colors.timber} chalk={{ seed: 'bologna-stall', width: 4 }} />
    <path d="M -130 -118 H 130" stroke={colors.arcade} strokeWidth={5} />
    <ChalkBox x={-110} y={-62} width={90} height={62} fill={colors.ochre} chalk={{ seed: 'bologna-crate', width: 3 }} />
    <path d="M -110 -31 H -20 M -65 -62 V 0" stroke={colors.timber} strokeWidth={4} />
    <ChalkShape path={`M -150 -306 L -110 -370 H 110 L 150 -306 ${scallops(150, -150, -306)} Z`} fill={colors.canvas} chalk={{ seed: 'bologna-awning', width: 4 }} />
    <path d={STRIPES} fill={colors.stripe} opacity={0.9} />
  </g>
);

/** A wicker basket of produce for a front corner; its inner side on +x. */
export const Basket: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    {[[20, -150], [62, -160], [104, -150], [44, -184], [86, -186]].map(([x, y], index) => <circle key={x + y!} cx={x} cy={y} r={26} fill={index % 2 ? colors.greens : colors.produce} />)}
    <ChalkShape path="M -40 -150 H 170 L 150 0 H -20 Z" fill={colors.ochre} chalk={{ seed: 'bologna-basket', width: 5 }} />
    <path d="M -34 -110 H 164 M -28 -70 H 158 M -22 -30 H 154 M 20 -150 L 30 0 M 70 -150 V 0 M 120 -150 L 112 0" stroke={colors.timber} strokeWidth={6} opacity={0.55} />
  </g>
);
