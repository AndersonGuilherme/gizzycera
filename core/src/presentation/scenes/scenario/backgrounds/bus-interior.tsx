import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Fill, Placed } from './parts.tsx';
import { CornerProp, FloorLines, FloorRows, spread } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'bus-interior'>;

// Inside a city bus, seen from the aisle, Gizzy style: a long band of windows on a soft street, a rail of hand grips
// above it, the seats in profile along the side, a ribbed floor and, in the front corner, a grab pole; chalk lines on
// the seats and the window frames. No route number, no sign.

// The window band is this many units high around the focus; the rail hangs this far above it.
const BAND_HIGH = 250;
const RAIL_OVER_BAND = 60;

// The soft street seen through the glass: low blocks and round trees along the bottom of the band, in video pixels.
const StreetView: FC<Readonly<{ layer: LayerProps<Colors>; bottom: number }>> = ({ layer, bottom }) => {
  const { colors, width, unit } = layer;
  const blocks = spread(14, -0.1, 1.05).map((at, index) => `M ${width * at} ${bottom} v ${-(60 + (index % 3) * 34) * unit} h ${80 * unit} V ${bottom} Z`);
  return (
    <g style={{ filter: `blur(${3 * unit}px)` }}>
      <path d={blocks.join(' ')} fill={colors.street} opacity={0.8} />
      {spread(7, 0.02, 0.98).map((at) => <circle key={at} cx={width * at} cy={bottom - 40 * unit} r={44 * unit} fill={colors.streetNear} opacity={0.85} />)}
      <rect x={-width * 0.1} y={bottom - 24 * unit} width={width * 1.2} height={24 * unit} fill={colors.streetNear} />
    </g>
  );
};

// The band of windows across the wall: one pane of the focus width centered on the focus, the others beside it.
const WindowBand: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const { focus, focusWidth } = backdrop;
  const [top, high] = [focus.y - (BAND_HIGH / 2) * unit, BAND_HIGH * unit];
  const reach = Math.ceil(focus.x / focusWidth) + 1;
  const panes = Array.from({ length: 2 * reach }, (_empty, index) => focus.x + (index - reach + 0.5) * focusWidth);
  return (
    <>
      <Fill id="bus-sky" layer={layer} stops={[[0, colors.skyTop], [1, colors.skyBottom]]} from={top} to={top + high} />
      <StreetView layer={layer} bottom={top + high} />
      <path d={`M ${-width * 0.1} ${top + high * 0.3} H ${width * 1.1}`} stroke={colors.windowFrame} strokeWidth={8 * unit} />
      {panes.map((x) => <ChalkBox key={x} x={x - focusWidth / 2 + 7 * unit} y={top} width={focusWidth - 14 * unit} height={high} corner={18 * unit} chalk={{ seed: `bus-pane${Math.round(x)}`, width: 4 * unit }} />)}
      <path d={panes.map((x) => `M ${x - focusWidth / 2} ${top} V ${top + high}`).join(' ')} stroke={colors.windowFrame} strokeWidth={14 * unit} />
      <rect x={-width * 0.1} y={top - 12 * unit} width={width * 1.2} height={14 * unit} fill={colors.windowFrame} />
      <rect x={-width * 0.1} y={top + high} width={width * 1.2} height={30 * unit} fill={colors.stripe} />
    </>
  );
};

// The rail along the ceiling with a strap and a grip every 130 units.
const Grips: FC<Readonly<{ layer: LayerProps<Colors>; y: number }>> = ({ layer, y }) => {
  const { colors, width, unit } = layer;
  const straps = Array.from({ length: Math.ceil(width / (130 * unit)) + 1 }, (_empty, index) => (index + 0.3) * 130 * unit);
  return (
    <>
      <path d={`M ${-width * 0.1} ${y} H ${width * 1.1}`} stroke={colors.rail} strokeWidth={12 * unit} strokeLinecap="round" />
      <path d={straps.map((x) => `M ${x} ${y} V ${y + 56 * unit}`).join(' ')} stroke={colors.strap} strokeWidth={10 * unit} />
      {straps.map((x) => <circle key={x} cx={x} cy={y + 78 * unit} r={20 * unit} fill="none" stroke={colors.grip} strokeWidth={9 * unit} />)}
    </>
  );
};

// A seat in profile, facing +x, standing on (0, 0): the cushion, the high back and the leg.
const Seat: FC<Readonly<{ colors: Colors; seed: string }>> = ({ colors, seed }) => (
  <g>
    <path d="M 40 0 V -90" stroke={colors.rail} strokeWidth={14} />
    <ChalkShape path="M -20 -96 H 110 Q 124 -96 124 -112 V -122 H -20 Z" fill={colors.seatShade} chalk={{ seed: `${seed}-cushion`, width: 4 }} />
    <ChalkShape path="M -40 -100 L -64 -300 Q -64 -320 -44 -320 H -20 Q -4 -320 -6 -300 L 10 -100 Z" fill={colors.seat} chalk={{ seed: `${seed}-back`, width: 4 }} />
    <path d="M -52 -316 H -10" stroke={colors.rail} strokeWidth={10} strokeLinecap="round" />
  </g>
);

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const { horizon, focus } = backdrop;
  const rail = focus.y - (BAND_HIGH / 2 + RAIL_OVER_BAND) * unit;
  const seats = Array.from({ length: Math.ceil(width / (240 * unit)) + 1 }, (_empty, index) => (index + 0.4) * 240 * unit);
  return (
    <>
      <Fill id="bus-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <rect x={-width * 0.1} y={-layer.height * 0.1} width={width * 1.2} height={rail - 40 * unit + layer.height * 0.1} fill={colors.ceiling} />
      <rect x={-width * 0.1} y={rail - 70 * unit} width={width * 1.2} height={16 * unit} fill={colors.light} />
      <WindowBand {...layer} />
      <Grips layer={layer} y={rail} />
      {seats.map((x) => <Placed key={x} x={x} y={horizon} scale={unit}><Seat colors={colors} seed={`bus-seat${Math.round(x)}`} /></Placed>)}
    </>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => (
  <>
    <Fill id="bus-floor" layer={layer} stops={[[0, layer.colors.floorFar], [1, layer.colors.floor]]} from={layer.backdrop.horizon} />
    <FloorRows layer={layer} color={layer.colors.seam} count={12} opacity={0.5} />
    <FloorLines layer={layer} color={layer.colors.seam} count={5} opacity={0.3} />
  </>
);

// The grab pole from the floor to the ceiling, near the frame's edge, with a ring halfway; its inner side on +x.
const Pole: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkBox x={40} y={-3000} width={34} height={3000} fill={colors.pole} chalk={{ seed: 'bus-pole', width: 4 }} />
    <rect x={62} y={-3000} width={8} height={3000} fill={colors.poleShade} opacity={0.6} />
    <ChalkBox x={30} y={-620} width={54} height={30} corner={8} fill={colors.poleShade} chalk={{ seed: 'bus-pole-ring', width: 3 }} />
    <ChalkDisc x={57} y={-14} radius={34} fill={colors.poleShade} chalk={{ seed: 'bus-pole-foot', width: 3 }} />
  </g>
);

const Front: FC<LayerProps<Colors>> = ({ colors, backdrop }) => (
  <CornerProp corner={backdrop.corners.right} right><Pole colors={colors} /></CornerProp>
);

export const busInterior: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
