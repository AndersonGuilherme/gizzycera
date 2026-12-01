import type { FC } from 'react';
import { Ceiling, ceilingLine, Courses } from './medievalParts.tsx';
import { Fill, Glow, Placed } from './parts.tsx';
import { CornerProp, FloorRows } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';
import { Anvil, Charcoal, Forge, QuenchTub, ToolRack, Vent, Workbench } from './workshopParts.tsx';

type Colors = ColorsOf<'medieval-workshop'>;

// A smith's workshop in Bologna, 1250, Gizzy style: stone walls blackened by soot under a beamed ceiling, the forge
// glowing on the left with its bellows and a heap of charcoal, tools hung on the right wall, a high vent and the
// workbench behind the characters with its top clear; the quench tub and the anvil in the front corners.

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const { horizon, focus } = backdrop;
  return (
    <>
      <Fill id="workshop-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <Courses layer={layer} span={[ceilingLine(layer), horizon]} size={62} color={colors.seam} />
      <Glow id="workshop-soot" x={width * 0.17} y={horizon - 520 * unit} radius={520 * unit} color={colors.soot} opacity={0.9} />
      <Glow id="workshop-warmth" x={width * 0.17} y={horizon - 120 * unit} radius={760 * unit} color={colors.glow} opacity={0.32} />
      <Ceiling layer={layer} boards={colors.ceiling} beam={colors.wood} seed="workshop-beam" />
      <Placed x={focus.x} y={Math.max(focus.y - 40 * unit, ceilingLine(layer) + 110 * unit)} scale={unit}><Vent colors={colors} /></Placed>
      <Placed x={width * 0.84} y={horizon - 330 * unit} scale={unit * 0.9}><ToolRack colors={colors} /></Placed>
    </>
  );
};

// Specks of grit and scale on the earth floor: fixed fractions of the floor (across, then down).
const GRIT = [[0.1, 0.2], [0.24, 0.5], [0.38, 0.15], [0.46, 0.7], [0.6, 0.35], [0.72, 0.62], [0.86, 0.25], [0.93, 0.8], [0.3, 0.88], [0.66, 0.9]] as const;

const Floor: FC<LayerProps<Colors>> = (layer) => {
  const { width, height, unit, colors, backdrop } = layer;
  const depth = height - backdrop.horizon;
  return (
    <>
      <Fill id="workshop-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={backdrop.horizon} />
      <FloorRows layer={layer} color={colors.seam} count={5} opacity={0.22} />
      <Glow id="workshop-floor-light" x={width * 0.2} y={backdrop.horizon + 40 * unit} radius={520 * unit} color={colors.glow} opacity={0.3} />
      {GRIT.map(([x, y]) => <ellipse key={x} cx={width * x} cy={backdrop.horizon + depth * y} rx={9 * unit} ry={4 * unit} fill={colors.coal} opacity={0.45} />)}
    </>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const { horizon, focus } = backdrop;
  return (
    <>
      <Floor {...layer} />
      <Placed x={Math.max(width * 0.17, 230 * unit)} y={horizon + 10 * unit} scale={unit * 0.85}><Forge colors={colors} /></Placed>
      <Placed x={width * 0.87} y={horizon + 30 * unit} scale={unit * 0.7}><Charcoal colors={colors} /></Placed>
      <Placed x={focus.x} y={horizon + 40 * unit} scale={unit * 0.9}><Workbench colors={colors} /></Placed>
    </>
  );
};

const Front: FC<LayerProps<Colors>> = ({ colors, backdrop }) => (
  <>
    <CornerProp corner={backdrop.corners.left}><QuenchTub colors={colors} /></CornerProp>
    <CornerProp corner={backdrop.corners.right} right><Anvil colors={colors} /></CornerProp>
  </>
);

export const medievalWorkshop: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
