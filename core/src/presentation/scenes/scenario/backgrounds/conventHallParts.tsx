import type { FC } from 'react';
import type { BOLOGNA_WATERS_PALETTES } from '../../../../domain/scenario/palettes/bolognaWatersPalettes.ts';
import { ChalkShape, Glow } from './parts.tsx';
import type { LayerProps } from './VectorBackgroundModel.ts';

export type HallColors = Readonly<Record<keyof typeof BOLOGNA_WATERS_PALETTES['convent-hall'], string>>;
type Piece = Readonly<{ colors: HallColors }>;

export const Vault: FC<LayerProps<HallColors>> = ({ width, unit, backdrop: { horizon }, colors }) => {
  const spring = horizon - 345 * unit;
  const peak = Math.max(40 * unit, spring - 320 * unit);
  const shoulder = spring + (peak - spring) * 0.57;
  const left = width * 0.13;
  const right = width * 0.87;
  const center = width * 0.5;
  const arch = `M ${left} ${horizon} V ${spring} Q ${left} ${shoulder} ${center} ${peak} Q ${right} ${shoulder} ${right} ${spring} V ${horizon}`;
  return (
    <>
      <path d={`M ${-width * 0.1} ${-100 * unit} H ${width * 1.1} V ${spring} H ${right} Q ${right} ${shoulder} ${center} ${peak} Q ${left} ${shoulder} ${left} ${spring} H ${-width * 0.1} Z`} fill={colors.vault} />
      <path d={`M ${-width * 0.1} ${spring} Q ${width * 0.42} ${spring - 215 * unit} ${width * 0.7} ${-120 * unit} M ${width * 1.1} ${spring} Q ${width * 0.58} ${spring - 215 * unit} ${width * 0.3} ${-120 * unit}`} fill="none" stroke={colors.pier} strokeWidth={9 * unit} opacity={0.5} />
      <ChalkShape path={arch} chalk={{ seed: 'convent-rib-shadow', width: 24 * unit, color: colors.pier }} />
      <path d={arch} fill="none" stroke={colors.rib} strokeWidth={11 * unit} />
    </>
  );
};

export const Lancet: FC<Piece> = ({ colors }) => (
  <>
    <path d="M -56 0 V -135 Q -56 -181 0 -218 Q 56 -181 56 -135 V 0 Z" fill={colors.reveal} />
    <path d="M -33 -13 V -131 Q -33 -165 0 -193 Q 33 -165 33 -131 V -13 Z" fill={colors.daylight} />
    <path d="M -64 1 H 64" stroke={colors.rib} strokeWidth={12} strokeLinecap="round" />
  </>
);

export const Lectern: FC<Piece> = ({ colors }) => (
  <>
    <ellipse cy={3} rx={58} ry={14} fill={colors.seam} opacity={0.32} />
    <path d="M -12 -152 H 15 L 23 -24 L 47 -7 H -43 L -21 -25 Z" fill={colors.oak} />
    <path d="M 12 -152 H 21 L 30 -27 L 52 -12 L 47 -7 L 23 -24 Z" fill={colors.woodDark} />
    <ChalkShape path="M -58 -150 L -42 -191 H 48 L 59 -152 L 52 -137 H -54 Z" fill={colors.woodLight} chalk={{ seed: 'convent-lectern', width: 4, color: colors.woodDark }} />
    <path d="M -54 -147 H 55" stroke={colors.oak} strokeWidth={8} />
  </>
);

export const HallBench: FC<Piece> = ({ colors }) => (
  <>
    <path d="M 18 -53 H 34 V -9 H 18 Z M 165 -53 H 181 V -9 H 165 Z" fill={colors.woodDark} />
    <path d="M 0 -54 L 28 -74 H 196 L 183 -54 Z" fill={colors.woodLight} />
    <path d="M 0 -54 H 183 V -42 H 0 Z" fill={colors.oak} />
  </>
);

/** The open book on the lectern's slope: two pale pages with faint lines, no writing; on the slope's middle. */
export const LecternBook: FC<Piece> = ({ colors }) => (
  <>
    <path d="M -50 -6 L -40 -34 Q -12 -40 0 -32 Q 12 -40 42 -34 L 50 -6 Q 14 -12 0 -4 Q -14 -12 -50 -6 Z" fill={colors.page} stroke={colors.seam} strokeWidth={2} />
    <path d="M -38 -24 Q -20 -28 -8 -24 M -40 -16 Q -20 -20 -8 -16 M 8 -24 Q 20 -28 38 -24 M 8 -16 Q 22 -20 40 -16" stroke={colors.seam} strokeWidth={2} opacity={0.5} fill="none" />
  </>
);

/** A plain iron candle stand with one candle, standing on (0, 0). The flame is still. */
export const CandleStand: FC<Piece> = ({ colors }) => (
  <>
    <Glow id="convent-candle-glow" x={0} y={-236} radius={70} color={colors.flame} opacity={0.35} />
    <path d="M -26 0 L 0 -24 L 26 0 M 0 -24 V -200 M -18 -200 H 18" stroke={colors.woodDark} strokeWidth={6} fill="none" strokeLinecap="round" />
    <path d="M -7 -200 V -228 H 7 V -200 Z" fill={colors.page} />
    <path d="M 0 -230 q -7 -10 0 -22 q 7 12 0 22 Z" fill={colors.flame} />
  </>
);

/** A stone bench running along the foot of the wall, `span` units long from (0, 0). */
export const WallBench: FC<Piece & Readonly<{ span: number }>> = ({ colors, span }) => (
  <>
    <path d={`M 0 -70 H ${span} V -58 H 0 Z`} fill={colors.pier} />
    <path d={`M 0 -58 H ${span} V 0 H 0 Z`} fill={colors.base} />
    <path d={`M 0 -58 H ${span}`} stroke={colors.seam} strokeWidth={4} opacity={0.5} />
  </>
);

/** A round-headed oak door with its stone frame, standing on (0, 0). */
export const HallDoor: FC<Piece> = ({ colors }) => (
  <>
    <ChalkShape path="M -96 0 V -230 Q -96 -320 0 -326 Q 96 -320 96 -230 V 0 Z" fill={colors.pier} chalk={{ seed: 'convent-door-frame', width: 4, color: colors.reveal }} />
    <path d="M -76 0 V -226 Q -76 -300 0 -306 Q 76 -300 76 -226 V 0 Z" fill={colors.oak} />
    <path d="M -38 -296 V 0 M 0 -306 V 0 M 38 -296 V 0" stroke={colors.woodDark} strokeWidth={3} opacity={0.6} />
    <circle cx={50} cy={-140} r={9} fill="none" stroke={colors.woodDark} strokeWidth={4} />
  </>
);
