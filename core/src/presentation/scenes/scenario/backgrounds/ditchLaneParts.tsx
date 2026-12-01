import type { FC } from 'react';
import type { BOLOGNA_WATERS_PALETTES } from '../../../../domain/scenario/palettes/bolognaWatersPalettes.ts';
import { ChalkShape, Grass, Placed } from './parts.tsx';
import type { LayerProps } from './VectorBackgroundModel.ts';

export type DitchColors = Readonly<Record<keyof typeof BOLOGNA_WATERS_PALETTES['ditch-lane'], string>>;
type Piece = Readonly<{ colors: DitchColors }>;

export const SideDoor: FC<Piece> = ({ colors }) => (
  <>
    <ChalkShape path="M -92 -9 V -211 Q 0 -310 92 -211 V -9 Z" fill={colors.brick} chalk={{ seed: 'ditch-door', width: 5, color: colors.renderShade }} />
    <path d="M -70 -12 V -201 Q 0 -272 70 -201 V -12 Z" fill={colors.doorShade} />
    <path d="M -56 -24 V -195 Q -9 -246 51 -206 V -24 Z" fill={colors.wood} />
    <path d="M -26 -35 V -219 M 10 -32 V -225 M 37 -34 V -212 M -54 -166 H 48 M -54 -75 H 48" fill="none" stroke={colors.doorShade} strokeWidth={5} />
    <circle cx={34} cy={-116} r={8} fill={colors.sill} />
    <path d="M -91 -15 H 92 L 110 12 H -108 Z" fill={colors.sill} />
    <path d="M -108 12 H 110 V 29 H -108 Z" fill={colors.bank} />
  </>
);

export const OpenDitch: FC<LayerProps<DitchColors>> = ({ width, height, unit, backdrop, colors }) => {
  const x = width * 0.39;
  const y = backdrop.horizon;
  const bottom = height * 1.1;
  return (
    <>
      <path d={`M ${x} ${y} Q ${width * 0.21} ${y + 115 * unit} ${-width * 0.16} ${bottom} H ${width * 0.16} Q ${width * 0.3} ${y + 110 * unit} ${x + 18 * unit} ${y} Z`} fill={colors.bank} />
      <path d={`M ${x} ${y + 6 * unit} Q ${width * 0.22} ${y + 143 * unit} ${-width * 0.12} ${bottom} H ${width * 0.11} Q ${width * 0.26} ${y + 122 * unit} ${x + 10 * unit} ${y + 6 * unit} Z`} fill={colors.water} />
      <path d={`M ${width * 0.09} ${height * 0.9} h ${37 * unit} M ${width * 0.24} ${y + 132 * unit} h ${21 * unit} M ${width * 0.31} ${y + 82 * unit} h ${17 * unit}`} stroke={colors.ripple} strokeWidth={3 * unit} strokeLinecap="round" />
      <Placed x={width * 0.17} y={height * 0.94} scale={unit}><Grass color={colors.grass} width={85} height={46} /></Placed>
      <Placed x={width * 0.22} y={y + 180 * unit} scale={unit}><Grass color={colors.grass} width={55} height={28} /></Placed>
    </>
  );
};

/** A small shuttered window with its sill, on its center; the shutters stand open. */
export const LaneWindow: FC<Piece> = ({ colors }) => (
  <>
    <path d="M -40 60 V -30 Q 0 -78 40 -30 V 60 Z" fill={colors.doorShade} />
    <path d="M -84 -34 L -44 -30 V 60 L -84 66 Z M 84 -34 L 44 -30 V 60 L 84 66 Z" fill={colors.shutter} />
    <path d="M -64 -20 V 54 M 64 -20 V 54" stroke={colors.doorShade} strokeWidth={4} opacity={0.5} />
    <path d="M -50 60 H 50 V 72 H -50 Z" fill={colors.sill} />
  </>
);

/** A plank laid over the ditch as a footbridge, seen from above in perspective; on its center. */
export const Plank: FC<Piece> = ({ colors }) => (
  <>
    <path d="M -150 -20 L 130 -34 L 150 14 L -140 30 Z" fill={colors.wood} />
    <path d="M -146 6 L 140 -10" stroke={colors.doorShade} strokeWidth={4} opacity={0.6} />
    <path d="M -140 30 L 150 14 L 150 24 L -140 40 Z" fill={colors.doorShade} />
  </>
);

/** Stones and a tuft of weeds for a front corner; inner side on +x. */
export const CornerStones: FC<Piece> = ({ colors }) => (
  <>
    <ChalkShape path="M -30 0 Q -40 -70 20 -84 Q 90 -92 110 -40 Q 120 0 90 0 Z" fill={colors.bank} chalk={{ seed: 'ditch-stone1', width: 4, color: colors.renderShade }} />
    <ChalkShape path="M 100 0 Q 104 -44 150 -46 Q 196 -40 194 0 Z" fill={colors.sill} chalk={{ seed: 'ditch-stone2', width: 4, color: colors.renderShade }} />
    <Placed x={40} y={-70} scale={1}><Grass color={colors.grass} width={70} height={40} /></Placed>
  </>
);
