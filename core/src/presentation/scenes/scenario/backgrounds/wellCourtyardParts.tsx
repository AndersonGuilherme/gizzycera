import type { FC } from 'react';
import type { BOLOGNA_WATERS_PALETTES } from '../../../../domain/scenario/palettes/bolognaWatersPalettes.ts';
import { ChalkShape } from './parts.tsx';
import type { LayerProps } from './VectorBackgroundModel.ts';

export type CourtyardColors = Readonly<Record<keyof typeof BOLOGNA_WATERS_PALETTES['well-courtyard'], string>>;
type Piece = Readonly<{ colors: CourtyardColors }>;

export const StoneWell: FC<Piece> = ({ colors }) => (
  <>
    <ellipse cy={3} rx={127} ry={29} fill={colors.shadow} opacity={0.24} />
    <path d="M -111 -104 H 111 V -20 C 109 32 -109 32 -111 -20 Z" fill={colors.stone} />
    <path d="M -111 -83 C -82 -49 54 -48 111 -81 M -111 -52 C -70 -19 71 -19 111 -50 M -108 -22 C -63 11 66 10 107 -22 M -65 -53 V -22 M 33 -49 V -18 M -25 -18 V 11 M 69 -23 V 5" fill="none" stroke={colors.mortar} strokeWidth={4} />
    <ChalkShape path="M -120 -103 C -120 -152 120 -152 120 -103 C 120 -55 -120 -55 -120 -103 Z" fill={colors.rim} chalk={{ seed: 'courtyard-well', width: 4, color: colors.mortar }} />
    <ellipse cy={-107} rx={96} ry={26} fill={colors.shadow} />
    <path d="M -70 -96 Q -10 -80 69 -96 Q 1 -112 -70 -96 Z" fill={colors.water} />
    <path d="M -99 -108 V -231 H 92 V -111 M -105 -226 H 101" fill="none" stroke={colors.wood} strokeWidth={13} strokeLinejoin="round" />
    <circle cy={-220} r={15} fill={colors.shadow} />
    <path d="M 0 -218 V -151" stroke={colors.wood} strokeWidth={5} />
    <path d="M -15 -149 Q 0 -168 15 -149 M -20 -149 L -15 -125 H 15 L 20 -149 Z" fill={colors.iron} stroke={colors.shadow} strokeWidth={3} />
  </>
);

export const LeaningShovel: FC<Piece> = ({ colors }) => (
  <>
    <path d="M -40 -178 L 5 -31" stroke={colors.wood} strokeWidth={8} strokeLinecap="round" />
    <ChalkShape path="M -11 -41 L 13 -49 L 29 -13 Q 24 5 10 7 L -7 -5 Z" fill={colors.iron} chalk={{ seed: 'courtyard-shovel', width: 3, color: colors.shadow }} />
  </>
);

export const TanneryCanal: FC<LayerProps<CourtyardColors>> = ({ width, height, unit, backdrop, colors }) => {
  const x = width * 0.78;
  const y = backdrop.horizon;
  const right = width * 1.12;
  const bottom = height * 1.1;
  return (
    <>
      <ellipse cx={x} cy={y - 8 * unit} rx={35 * unit} ry={26 * unit} fill={colors.shadow} />
      <path d={`M ${x - 37 * unit} ${y} Q ${width * 0.74} ${height * 0.86} ${width * 0.91} ${bottom} H ${right} L ${x + 36 * unit} ${y} Z`} fill={colors.stone} />
      <path d={`M ${x - 17 * unit} ${y - 9 * unit} Q ${width * 0.76} ${height * 0.86} ${width * 0.96} ${bottom} H ${right} L ${x + 15 * unit} ${y - 9 * unit} Z`} fill={colors.water} />
      <path d={`M ${x + 3 * unit} ${y + 41 * unit} q ${15 * unit} ${6 * unit} ${27 * unit} 0 M ${width * 0.83} ${height * 0.87} q ${26 * unit} ${10 * unit} ${49 * unit} 0`} fill="none" stroke={colors.ripple} strokeWidth={3 * unit} opacity={0.7} />
    </>
  );
};

// The roofs of the houses behind the courtyard wall, and one far family tower (units, standing on the wall top).
const ROOFS = 'M -980 0 V -70 L -820 -120 L -660 -70 V 0 Z M -600 0 V -44 L -470 -96 L -330 -44 V 0 Z M 240 0 V -60 L 420 -118 L 600 -60 V 0 Z M 660 0 V -38 L 800 -90 L 980 -38 V 0 Z';

/** Tiled roofs peeking over the wall, a chimney and a far tower in the dawn haze. */
export const Rooftops: FC<Piece> = ({ colors }) => (
  <>
    <path d="M -150 0 V -300 H -90 V 0 Z" fill={colors.dawn} opacity={0.9} />
    <path d="M -156 -300 H -84 V -316 H -156 Z M -156 -316 h 14 v -14 h -14 Z M -127 -316 h 14 v -14 h -14 Z M -98 -316 h 14 v -14 h -14 Z" fill={colors.roof} opacity={0.75} />
    <path d="M -132 -250 h 10 v 20 h -10 Z M -118 -170 h 10 v 20 h -10 Z M -134 -90 h 10 v 20 h -10 Z" fill={colors.roof} opacity={0.6} />
    <path d={ROOFS} fill={colors.roof} />
    <path d="M -820 -120 L -660 -70 M 420 -118 L 600 -60" stroke={colors.shadow} strokeWidth={6} opacity={0.4} />
    <path d="M 470 -100 v -60 h 30 v 70 Z" fill={colors.brick} />
  </>
);

/** A plank gate in the back wall: round-headed, two iron straps, its stone step. */
export const Gate: FC<Piece> = ({ colors }) => (
  <>
    <ChalkShape path="M -70 0 V -150 Q -70 -215 0 -222 Q 70 -215 70 -150 V 0 Z" fill={colors.wood} chalk={{ seed: 'courtyard-gate', width: 4, color: colors.shadow }} />
    <path d="M -35 -212 V 0 M 0 -222 V 0 M 35 -212 V 0" stroke={colors.shadow} strokeWidth={3} opacity={0.5} />
    <path d="M -70 -160 H 40 M -70 -50 H 40" stroke={colors.iron} strokeWidth={10} strokeLinecap="round" />
    <path d="M -86 0 H 86 V 14 H -86 Z" fill={colors.stone} />
  </>
);

/** Hides stretched on a wooden frame to dry, the tanners' mark on the courtyard; standing on (0, 0). */
export const HideRack: FC<Piece> = ({ colors }) => (
  <>
    <path d="M -130 0 V -250 M 130 0 V -250 M -146 -236 H 146" stroke={colors.wood} strokeWidth={12} strokeLinecap="round" />
    <ChalkShape path="M -110 -226 Q -60 -236 -14 -226 Q -6 -170 -20 -110 Q -66 -96 -104 -110 Q -120 -170 -110 -226 Z" fill={colors.hide} chalk={{ seed: 'courtyard-hide1', width: 3, color: colors.shadow }} />
    <ChalkShape path="M 14 -226 Q 62 -238 112 -226 Q 122 -160 106 -96 Q 60 -84 20 -98 Q 4 -160 14 -226 Z" fill={colors.rim} chalk={{ seed: 'courtyard-hide2', width: 3, color: colors.shadow }} />
    <path d="M -100 -200 l -10 -26 M -24 -200 l 10 -26 M 24 -200 l -10 -26 M 102 -200 l 10 -26" stroke={colors.shadow} strokeWidth={3} />
  </>
);

/** A low wooden tub of soaking water for a front corner; its inner side on +x. */
export const Tub: FC<Piece> = ({ colors }) => (
  <>
    <ChalkShape path="M -40 -120 H 180 L 162 0 H -22 Z" fill={colors.wood} chalk={{ seed: 'courtyard-tub', width: 5, color: colors.shadow }} />
    <ellipse cx={70} cy={-120} rx={110} ry={18} fill={colors.water} />
    <path d="M -36 -88 H 176 M -28 -30 H 168" stroke={colors.iron} strokeWidth={9} />
    <path d="M 20 -150 L 120 -112" stroke={colors.wood} strokeWidth={8} strokeLinecap="round" />
  </>
);

/** Weeds at the foot of the wall: a few tufts spread across `width` units. */
export const Weeds: FC<Piece & Readonly<{ width: number }>> = ({ colors, width }) => (
  <path d={[0.05, 0.31, 0.47, 0.88].map((share) => `M ${share * width} 0 l 6 -22 l 4 18 l 6 -28 l 4 26 l 7 -16 l 3 22 Z`).join(' ')} fill={colors.weed} />
);
