import type { FC } from 'react';
import { Hearth, Shelf, Table, WasteCorner, WaterCorner, Window } from './houseParts.tsx';
import { Ceiling, ceilingLine, Patches } from './medievalParts.tsx';
import { Fill, Placed } from './parts.tsx';
import { CornerProp, FloorLines, FloorRows } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'medieval-house'>;

// A simple house of Bologna in 1250, Gizzy style: limewashed walls under a beamed ceiling, a small window throwing its
// light across the room, a stone hearth with a small fire, the table and its bench, a shelf with pots and drying herbs
// between the characters; in the front corners, clean water (left) and the slop bucket (right), apart.

// The window, high on the left wall, in video pixels (its light reaches the floor from there).
const windowAt = ({ width, unit, backdrop }: LayerProps<Colors>) => ({ x: width * 0.14, y: backdrop.horizon - 430 * unit });

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { unit, colors, backdrop } = layer;
  const { horizon, focus } = backdrop;
  const opening = windowAt(layer);
  return (
    <>
      <Fill id="house-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <Patches layer={layer} span={[ceilingLine(layer), horizon]} tones={[colors.light, colors.grime]} />
      <Fill id="house-grime" layer={layer} stops={[[0, colors.wall], [1, colors.grime]]} from={horizon - 80 * unit} to={horizon} />
      <Ceiling layer={layer} boards={colors.ceiling} beam={colors.wood} seed="house-beam" />
      <Placed x={opening.x} y={opening.y} scale={unit}><Window colors={colors} /></Placed>
      <Placed x={focus.x} y={focus.y + 60 * unit} scale={unit * 0.9}><Shelf colors={colors} /></Placed>
    </>
  );
};

// The window's light on the floor: a pale band from the window down and to the right.
const Sunbeam: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const { x, y } = windowAt(layer);
  const floor = backdrop.horizon + 260 * unit;
  return <path d={`M ${x - 50 * unit} ${y - 40 * unit} L ${x + 60 * unit} ${y + 60 * unit} L ${width * 0.52} ${floor} L ${width * 0.3} ${floor} Z`} fill={colors.light} opacity={0.16} />;
};

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  return (
    <>
      <Fill id="house-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={backdrop.horizon} />
      <FloorRows layer={layer} color={colors.seam} count={6} opacity={0.3} />
      <FloorLines layer={layer} color={colors.seam} count={9} opacity={0.22} />
      <Sunbeam {...layer} />
      <Placed x={width * 0.84} y={backdrop.horizon + 10 * unit} scale={unit * 0.85}><Hearth colors={colors} /></Placed>
      <Placed x={width * 0.16} y={backdrop.horizon + 40 * unit} scale={unit * 0.8}><Table colors={colors} /></Placed>
    </>
  );
};

const Front: FC<LayerProps<Colors>> = ({ colors, backdrop }) => (
  <>
    <CornerProp corner={backdrop.corners.left}><WaterCorner colors={colors} /></CornerProp>
    <CornerProp corner={backdrop.corners.right} right><WasteCorner colors={colors} /></CornerProp>
  </>
);

export const medievalHouse: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
