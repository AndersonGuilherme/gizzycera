import type { FC } from 'react';
import { ChalkBox, ChalkShape, Glow } from './parts.tsx';
import type { ColorsOf } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'medieval-workshop'>;
type Props = Readonly<{ colors: Colors }>;

// The smith's workshop, drawn in units standing on (0, 0) (the rack and the vent on their centers).

// The coals on the forge's hearth, their flames and sparks.
const Coals: FC<Props> = ({ colors }) => (
  <g>
    <Glow id="forge-fire" x={0} y={-190} radius={260} color={colors.glow} opacity={0.75} />
    <path d="M -130 -160 L -104 -184 L -76 -170 L -50 -196 L -20 -178 L 6 -200 L 34 -176 L 62 -192 L 92 -174 L 130 -160 Z" fill={colors.coal} />
    <path d="M -60 -184 Q -66 -230 -36 -256 Q -32 -222 -12 -230 Q -14 -270 16 -290 Q 16 -246 36 -232 Q 56 -214 40 -186 Z" fill={colors.flame} opacity={0.9} />
    <path d="M -96 -176 l 14 -6 m 20 4 l 16 -10 m 22 10 l 14 -8 m 24 2 l 14 -8 m 20 10 l 14 -6 m 18 4 l 12 -4" stroke={colors.ember} strokeWidth={8} strokeLinecap="round" />
    <path d="M -30 -300 h 3 m 40 -22 h 3 m 26 6 h 3 m -100 -30 h 3 m 60 -40 h 3" stroke={colors.flame} strokeWidth={6} strokeLinecap="round" />
  </g>
);

/** The forge: a brick hearth with its coals and flames under a sooty hood, the bellows on its left. */
export const Forge: FC<Props> = ({ colors }) => (
  <g>
    <ChalkShape path="M -150 -300 L -80 -380 V -700 H 80 V -380 L 150 -300 Z" fill={colors.soot} chalk={{ seed: 'forge-hood', width: 4 }} />
    <Coals colors={colors} />
    <ChalkBox x={-170} y={-160} width={340} height={160} fill={colors.brick} chalk={{ seed: 'forge-brick', width: 5 }} />
    <path d="M -170 -110 H 170 M -170 -56 H 170 M -100 -160 V -110 M 20 -160 V -110 M 120 -160 V -110 M -40 -110 V -56 M 80 -110 V -56 M -120 -56 V 0 M 30 -56 V 0" stroke={colors.coal} strokeWidth={4} opacity={0.5} />
    <path d="M -170 -160 H 170" stroke={colors.ember} strokeWidth={6} opacity={0.7} />
    <path d="M -180 -176 L -150 -150" stroke={colors.iron} strokeWidth={10} />
    <ChalkShape path="M -228 -262 L -168 -200 L -182 -178 L -224 -198 Z" fill={colors.leather} chalk={{ seed: 'forge-bellows', width: 4 }} />
    <path d="M -228 -262 L -236 -288 M -216 -226 Q -198 -222 -204 -202" stroke={colors.wood} strokeWidth={7} fill="none" />
  </g>
);

/** A heap of charcoal on the floor, with a shovel stuck in it. */
export const Charcoal: FC<Props> = ({ colors }) => (
  <g>
    <path d="M 30 -10 L 80 -150" stroke={colors.wood} strokeWidth={8} />
    <ChalkShape path="M -110 0 Q -90 -70 -30 -90 Q 20 -110 60 -70 Q 110 -40 116 0 Z" fill={colors.coal} chalk={{ seed: 'charcoal-heap', width: 4 }} />
    <path d="M -70 -40 l 14 -8 l 8 12 Z M -20 -70 l 16 -6 l 4 14 Z M 30 -50 l 12 -10 l 10 12 Z M 70 -24 l 14 -4 l 2 12 Z M -40 -16 l 12 -6 l 6 10 Z" fill={colors.seam} />
    <path d="M 62 -40 L 96 -30 L 92 -2 L 58 -12 Z" fill={colors.iron} />
  </g>
);

/** The tools on the wall: a rack with hammers, tongs and a file, and two horseshoes on pegs. */
export const ToolRack: FC<Props> = ({ colors }) => (
  <g>
    <ChalkBox x={-150} y={-90} width={300} height={30} fill={colors.wood} chalk={{ seed: 'forge-rack', width: 4 }} />
    <path d="M -110 -60 V 60 M -50 -60 V 40 M 30 -64 L 10 50 M 30 -64 L 50 50 M 104 -60 V 50" stroke={colors.edge} strokeWidth={9} strokeLinecap="round" />
    <path d="M -134 50 H -86 V 78 H -134 Z M -70 30 H -30 V 52 H -70 Z" fill={colors.iron} stroke={colors.edge} strokeWidth={3} />
    <path d="M -100 -150 Q -100 -190 -70 -190 Q -40 -190 -40 -150 M 40 -150 Q 40 -190 70 -190 Q 100 -190 100 -150" stroke={colors.iron} strokeWidth={12} fill="none" strokeLinecap="round" />
  </g>
);

/** A small high vent with an iron bar, letting a little daylight in. */
export const Vent: FC<Props> = ({ colors }) => (
  <g>
    <ChalkBox x={-70} y={-45} width={140} height={90} corner={8} fill={colors.daylight} chalk={{ seed: 'forge-vent', width: 4 }} />
    <path d="M -23 -45 V 45 M 23 -45 V 45" stroke={colors.iron} strokeWidth={9} />
    <path d="M -84 52 H 84" stroke={colors.wood} strokeWidth={12} />
  </g>
);

/** The workbench at the back, its top left clear for the props of the scene; a vise on one end. */
export const Workbench: FC<Props> = ({ colors }) => (
  <g>
    <path d="M -170 -120 L -160 0 M 170 -120 L 160 0 M -164 -40 H 164" stroke={colors.wood} strokeWidth={20} />
    <ChalkShape path="M -190 -150 H 190 L 200 -124 H -200 Z" fill={colors.woodTop} chalk={{ seed: 'workbench', width: 4 }} />
    <path d="M -200 -124 H 200 V -110 H -200 Z" fill={colors.wood} />
    <path d="M 150 -150 V -176 H 196 V -150 M 196 -164 H 220" stroke={colors.iron} strokeWidth={10} fill="none" />
  </g>
);

/** The quench tub: a half barrel of water by the anvil; its inner side on +x. */
export const QuenchTub: FC<Props> = ({ colors }) => (
  <g transform="translate(40 0)">
    <ChalkShape path="M -30 -190 H 180 L 164 0 H -14 Z" fill={colors.wood} chalk={{ seed: 'quench-tub', width: 5 }} />
    <ellipse cx={75} cy={-190} rx={105} ry={18} fill={colors.water} />
    <path d="M -24 -130 H 174 M -18 -50 H 168" stroke={colors.iron} strokeWidth={10} />
    <path d="M 20 -190 V 0 M 75 -190 V 0 M 130 -190 V 0" stroke={colors.woodTop} strokeWidth={4} opacity={0.45} />
    <path d="M 110 -200 L 150 -290 M 140 -200 L 160 -286" stroke={colors.iron} strokeWidth={8} strokeLinecap="round" />
  </g>
);

/** The anvil on its stump; its inner side on +x. */
export const Anvil: FC<Props> = ({ colors }) => (
  <g transform="translate(40 0)">
    <ChalkShape path="M 40 -160 H 190 L 180 -10 Q 115 12 50 -10 Z" fill={colors.wood} chalk={{ seed: 'anvil-block', width: 5 }} />
    <path d="M 80 -150 L 76 -20 M 150 -152 L 144 -14" stroke={colors.woodTop} strokeWidth={6} opacity={0.6} />
    <ChalkShape path="M -30 -240 H 220 V -220 L 160 -206 L 150 -182 H 178 V -160 H 60 V -182 H 90 L 78 -206 Q 16 -206 -30 -240 Z" fill={colors.iron} chalk={{ seed: 'anvil-iron', width: 4, color: colors.edge }} />
    <path d="M 0 -232 H 214" stroke={colors.ember} strokeWidth={4} opacity={0.5} />
    <path d="M 110 -250 L 180 -280 M 168 -292 L 196 -268" stroke={colors.iron} strokeWidth={10} strokeLinecap="round" />
  </g>
);
