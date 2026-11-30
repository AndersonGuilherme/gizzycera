import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Fill, Glow, Placed } from './parts.tsx';
import { CornerProps, FloorRows } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'stadium-stands'>;

// Stadium stands on game day, before the crowd comes in, Gizzy style: a roof with floodlights over tiers of empty
// seats in two colors, split by stairways, a painted barrier at the foot of the stands, the concrete walkway the
// characters stand on and, in both front corners, a metal railing; chalk lines on the barrier and the railings.

// The roof edge sits this many units over the focus; a stairway every `SECTION` units, one of them on the focus.
const ROOF_OVER_FOCUS = 200;
const SECTION = 640;
const BARRIER_HIGH = 70;

type RowsProps = Readonly<{ layer: LayerProps<Colors>; top: number; bottom: number; size: number }>;

// Tiers of empty seats from `top` to `bottom` (video pixels), each row `size` units high: a concrete step and the seat
// backs, blue and yellow by section, with a stairway between the sections.
const Tiers: FC<RowsProps> = ({ layer, top, bottom, size }) => {
  const { colors, width, unit, backdrop } = layer;
  const [row, seat] = [size * unit, size * 0.9 * unit];
  const rows = Array.from({ length: Math.round((bottom - top) / row) }, (_empty, index) => bottom - (index + 1) * row);
  const seats = Array.from({ length: Math.ceil((width * 1.2) / seat) }, (_empty, index) => -width * 0.1 + index * seat);
  const section = (x: number) => Math.floor((x - backdrop.focus.x) / (SECTION * unit) + 0.5);
  const backs = (odd: number) => seats.filter((x) => Math.abs(section(x) % 2) === odd).flatMap((x) => rows.map((y) => `M ${x + seat * 0.15} ${y + row * 0.45} h ${seat * 0.7} v ${-row * 0.35} q 0 ${-row * 0.15} ${-seat * 0.15} ${-row * 0.15} h ${-seat * 0.4} q ${-seat * 0.15} 0 ${-seat * 0.15} ${row * 0.15} Z`));
  return (
    <>
      <rect x={-width * 0.1} y={top} width={width * 1.2} height={bottom - top} fill={colors.step} />
      <path d={rows.map((y) => `M ${-width * 0.1} ${y + row} H ${width * 1.1}`).join(' ')} stroke={colors.stepShade} strokeWidth={6 * unit} />
      <path d={backs(0).join(' ')} fill={colors.seatA} />
      <path d={backs(1).join(' ')} fill={colors.seatB} />
      <path d={[...backs(0), ...backs(1)].join(' ')} fill="none" stroke={colors.seatShade} strokeWidth={2 * unit} opacity={0.5} />
      <Stairways layer={layer} top={top} bottom={bottom} size={size} />
    </>
  );
};

// The stairways between the sections, on the focus and every `SECTION` units, with a tread per half row.
const Stairways: FC<RowsProps> = ({ layer, top, bottom, size }) => {
  const { colors, width, unit, backdrop } = layer;
  const reach = Math.ceil(width / (SECTION * unit)) + 1;
  const xs = Array.from({ length: 2 * reach + 1 }, (_empty, index) => backdrop.focus.x + (index - reach + 0.5) * SECTION * unit);
  const treads = Array.from({ length: Math.round((bottom - top) / (size * 0.5 * unit)) }, (_empty, index) => bottom - index * size * 0.5 * unit);
  const wide = 60 * unit;
  return (
    <>
      <path d={xs.map((x) => `M ${x - wide / 2} ${top} h ${wide} V ${bottom} h ${-wide} Z`).join(' ')} fill={colors.aisle} />
      <path d={xs.flatMap((x) => treads.map((y) => `M ${x - wide / 2} ${y} h ${wide}`)).join(' ')} stroke={colors.stepShade} strokeWidth={3 * unit} />
    </>
  );
};

// A bank of floodlights on its frame, centered on (0, 0), drawn in units.
const Floodlights: FC<Readonly<{ colors: Colors; seed: string }>> = ({ colors, seed }) => (
  <g>
    <Glow id={`${seed}-light`} x={0} y={0} radius={220} color={colors.floodlight} opacity={0.5} />
    <ChalkBox x={-130} y={-60} width={260} height={120} corner={10} fill={colors.tower} chalk={{ seed, width: 4 }} />
    {[-80, 0, 80].flatMap((x) => [-25, 25].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={20} fill={colors.floodlight} />))}
  </g>
);

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, height, unit, backdrop } = layer;
  const roof = backdrop.focus.y - ROOF_OVER_FOCUS * unit;
  return (
    <>
      <Fill id="stands-sky" layer={layer} stops={[[0, colors.skyTop], [1, colors.skyBottom]]} to={roof} />
      <Tiers layer={layer} top={roof} bottom={backdrop.horizon} size={64} />
      <rect x={-width * 0.1} y={-height * 0.1} width={width * 1.2} height={roof - 40 * unit + height * 0.1} fill={colors.roof} />
      <rect x={-width * 0.1} y={roof - 40 * unit} width={width * 1.2} height={40 * unit} fill={colors.roofShade} />
      {[0.18, 0.82].map((at) => <Placed key={at} x={width * at} y={roof + 30 * unit} scale={unit * 0.7}><Floodlights colors={colors} seed={`stands-lights${at}`} /></Placed>)}
    </>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const wall = backdrop.horizon - BARRIER_HIGH * unit;
  return (
    <>
      <Tiers layer={layer} top={wall - 3 * 84 * unit} bottom={wall} size={84} />
      <ChalkBox x={-width * 0.1} y={wall} width={width * 1.2} height={BARRIER_HIGH * unit} fill={colors.barrier} chalk={{ seed: 'stands-barrier', width: 4 * unit }} />
      <rect x={-width * 0.1} y={wall - 8 * unit} width={width * 1.2} height={14 * unit} fill={colors.barrierTop} />
      <Fill id="stands-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={backdrop.horizon} />
      <FloorRows layer={layer} color={colors.seam} count={6} opacity={0.4} />
    </>
  );
};

// A metal railing reaching in from the frame's edge, its rounded end on +x, standing on (0, 0).
const Railing: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M -200 -150 H 150 M -60 0 V -280 M 60 0 V -280" stroke={colors.railShade} strokeWidth={12} strokeLinecap="round" />
    <ChalkShape path="M -200 -300 H 150 Q 180 -300 180 -270 V 0 H 156 V -270 Q 156 -276 150 -276 H -200 Z" fill={colors.rail} chalk={{ seed: 'stands-rail', width: 4 }} />
    <ChalkDisc x={168} y={-6} radius={22} fill={colors.railShade} chalk={{ seed: 'stands-rail-foot', width: 3 }} />
  </g>
);

const Front: FC<LayerProps<Colors>> = (layer) => <CornerProps layer={layer}><Railing colors={layer.colors} /></CornerProps>;

export const stadiumStands: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
