import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Fill, Placed } from './parts.tsx';
import { Faucet, SkyWindow, Tiles } from './routineParts.tsx';
import { CornerProp, FloorLines, FloorRows } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'kitchen'>;

// A home kitchen in the morning, Gizzy style: a tiled wall with a window over the sink behind the characters, upper
// cabinets on both sides, the stove and the fridge on the left, a terracotta floor and, in front, the corner of the
// table with the coffee pot; chalk lines on the furniture.

// The window, in units around the backdrop's focus, and the upper cabinets.
const WINDOW = { wide: 300, high: 230 } as const;
const CABINET = { wide: 240, high: 150 } as const;

const Window: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <SkyWindow wide={WINDOW.wide} high={WINDOW.high} sky={[colors.skyTop, colors.skyBottom]} sun={colors.sun} frame={colors.windowFrame} seed="kitchen-window" />
    <ChalkShape path="M -150 30 H 150 V 108 Q 112 96 75 108 Q 38 96 0 108 Q -38 96 -75 108 Q -112 96 -150 108 Z" fill={colors.curtain} chalk={{ seed: 'kitchen-curtain', width: 4 }} />
    <path d="M -162 30 H 162" stroke={colors.knob} strokeWidth={6} strokeLinecap="round" />
  </g>
);

// An upper cabinet with two doors, centered on (0, 0).
const Cabinet: FC<Readonly<{ colors: Colors; seed: string }>> = ({ colors, seed }) => (
  <g>
    <ChalkBox x={-CABINET.wide / 2} y={-CABINET.high / 2} width={CABINET.wide} height={CABINET.high} corner={6} fill={colors.cabinet} chalk={{ seed, width: 4 }} />
    <rect x={-104} y={-60} width={92} height={120} rx={6} fill={colors.cabinetShade} opacity={0.45} />
    <rect x={12} y={-60} width={92} height={120} rx={6} fill={colors.cabinetShade} opacity={0.45} />
    <circle cx={-22} cy={38} r={7} fill={colors.knob} />
    <circle cx={22} cy={38} r={7} fill={colors.knob} />
  </g>
);

// The counter along the wall, 100 units high on the horizon, with its doors and the sink under the window.
const Counter: FC<Readonly<{ layer: LayerProps<Colors> }>> = ({ layer }) => {
  const { colors, width, unit, backdrop } = layer;
  const top = backdrop.horizon - 100 * unit;
  const doors = Array.from({ length: Math.ceil(width / (120 * unit)) + 2 }, (_empty, index) => (index - 1) * 120 * unit);
  return (
    <>
      <rect x={-width * 0.1} y={top} width={width * 1.2} height={100 * unit} fill={colors.cabinet} />
      <path d={doors.map((x) => `M ${x} ${top + 24 * unit} V ${backdrop.horizon - 8 * unit}`).join(' ')} stroke={colors.cabinetShade} strokeWidth={5 * unit} />
      <rect x={-width * 0.1} y={top - 14 * unit} width={width * 1.2} height={20 * unit} fill={colors.counter} />
      <rect x={backdrop.focus.x - 90 * unit} y={top - 12 * unit} width={180 * unit} height={12 * unit} rx={4 * unit} fill={colors.steel} />
      <Placed x={backdrop.focus.x} y={top - 14 * unit} scale={unit}><Faucet color={colors.steel} seed="kitchen-faucet" /></Placed>
    </>
  );
};

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, unit, backdrop } = layer;
  const { horizon, focus } = backdrop;
  // Each cabinet sits halfway between the frame's side and the window.
  const side = (focus.x - (WINDOW.wide / 2) * unit) / 2;
  return (
    <>
      <Fill id="kitchen-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <Tiles layer={layer} top={focus.y} bottom={horizon} size={50} tile={colors.tile} grout={colors.grout} />
      <Counter layer={layer} />
      <Placed x={focus.x} y={focus.y} scale={unit}><Window colors={colors} /></Placed>
      <Placed x={side} y={focus.y - 20 * unit} scale={unit}><Cabinet colors={colors} seed="kitchen-cabinet-left" /></Placed>
      <Placed x={layer.width - side} y={focus.y - 20 * unit} scale={unit}><Cabinet colors={colors} seed="kitchen-cabinet-right" /></Placed>
    </>
  );
};

// The fridge (centered on 0) and the stove beside it (on +x), standing on (0, 0).
const Appliances: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkBox x={-90} y={-420} width={180} height={420} corner={22} fill={colors.fridge} chalk={{ seed: 'kitchen-fridge', width: 5 }} />
    <path d="M -90 -290 H 90" stroke={colors.fridgeShade} strokeWidth={8} />
    <path d="M 66 -380 V -320 M 66 -260 V -170" stroke={colors.fridgeShade} strokeWidth={12} strokeLinecap="round" />
    <ChalkBox x={110} y={-200} width={170} height={200} corner={8} fill={colors.stove} chalk={{ seed: 'kitchen-stove', width: 5 }} />
    <rect x={130} y={-130} width={130} height={90} rx={8} fill={colors.burner} opacity={0.8} />
    <path d="M 140 -150 H 250" stroke={colors.steel} strokeWidth={8} strokeLinecap="round" />
    {[150, 180, 210, 240].map((x) => <circle key={x} cx={x} cy={-178} r={7} fill={colors.knob} />)}
    <ellipse cx={155} cy={-204} rx={30} ry={7} fill={colors.burner} />
    <ellipse cx={235} cy={-204} rx={30} ry={7} fill={colors.burner} />
  </g>
);

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  return (
    <>
      <Fill id="kitchen-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={backdrop.horizon} />
      <FloorRows layer={layer} color={colors.seam} count={8} opacity={0.45} />
      <FloorLines layer={layer} color={colors.seam} count={11} opacity={0.45} />
      <Placed x={width * 0.06} y={backdrop.horizon + 20 * unit} scale={unit}><Appliances colors={colors} /></Placed>
    </>
  );
};

// The corner of the table with a cloth, the coffee pot and a mug; drawn in prop units, its inner side on +x.
const TableCorner: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M 150 -230 V 0" stroke={colors.tableShade} strokeWidth={26} />
    <ChalkBox x={-220} y={-250} width={420} height={26} corner={6} fill={colors.table} chalk={{ seed: 'kitchen-table', width: 5 }} />
    <ChalkShape path="M -220 -252 H 120 L 136 -180 Q 60 -170 -220 -180 Z" fill={colors.cloth} chalk={{ seed: 'kitchen-cloth', width: 4 }} />
    <ChalkShape path="M 20 -252 Q 4 -330 34 -360 H 106 Q 136 -330 120 -252 Z" fill={colors.coffeePot} chalk={{ seed: 'kitchen-pot', width: 4 }} />
    <path d="M 118 -320 Q 150 -330 164 -360" stroke={colors.coffeePot} strokeWidth={12} strokeLinecap="round" fill="none" />
    <path d="M 24 -340 Q -8 -320 22 -280" stroke={colors.coffeePot} strokeWidth={10} fill="none" />
    <ChalkDisc x={70} y={-366} radius={10} fill={colors.burner} chalk={{ seed: 'kitchen-lid', width: 3 }} />
    <ChalkBox x={150} y={-306} width={44} height={54} corner={8} fill={colors.mug} chalk={{ seed: 'kitchen-mug', width: 4 }} />
  </g>
);

// A wooden chair seen from the front, cut by the frame; its inner side on +x.
const Chair: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M -40 0 V -440 M 120 0 V -440" stroke={colors.chair} strokeWidth={22} strokeLinecap="round" />
    <ChalkBox x={-56} y={-450} width={192} height={44} corner={10} fill={colors.chair} chalk={{ seed: 'kitchen-chair-top', width: 4 }} />
    <path d="M -40 -360 H 120" stroke={colors.chair} strokeWidth={16} />
    <ChalkBox x={-70} y={-230} width={220} height={30} corner={6} fill={colors.tableShade} chalk={{ seed: 'kitchen-seat', width: 4 }} />
  </g>
);

const Front: FC<LayerProps<Colors>> = ({ colors, backdrop }) => (
  <>
    <CornerProp corner={backdrop.corners.left}><TableCorner colors={colors} /></CornerProp>
    <CornerProp corner={backdrop.corners.right} right><Chair colors={colors} /></CornerProp>
  </>
);

export const kitchen: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
