import type { FC } from 'react';
import { Ceiling, ceilingLine, Patches } from './medievalParts.tsx';
import { Fill, Placed } from './parts.tsx';
import { FloorLines, FloorRows } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';
import { Board, BrickScar, Door, PalaceWindow, Shelves, type SchoolColors } from './workshopSchoolParts.tsx';

type SchoolLayer = LayerProps<SchoolColors>;

// The workshop-school of Bologna, Gizzy style: a bare plastered room under a beamed ceiling, a plank board on the wall,
// a few shelves, the door the benches come in through and, in the middle, a deep window onto the square's invented
// palace. No benches drawn: the scenes bring them in as props. The stage in front of the window stays clear.

const Wall: FC<SchoolLayer> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const { horizon, focus } = backdrop;
  const windowY = Math.max(focus.y, ceilingLine(layer) + 152 * unit);
  return (
    <>
      <Fill id="school-wall" layer={layer} to={horizon} stops={[[0, colors.wallTop], [1, colors.wall]]} />
      <Patches layer={layer} span={[ceilingLine(layer), horizon]} tones={[colors.lime, colors.wallTop]} />
      <Ceiling layer={layer} boards={colors.ceiling} beam={colors.timber} seed="school-ceiling" />
      <path d={`M ${-width * 0.1} ${horizon - 26 * unit} H ${width * 1.1} V ${horizon} H ${-width * 0.1} Z`} fill={colors.shelfShade} opacity={0.35} />
      <Placed x={width * 0.9} y={horizon - 400 * unit} scale={unit * 0.9}><BrickScar colors={colors} /></Placed>
      <Placed x={width * 0.56} y={horizon - 60 * unit} scale={unit * 0.6}><BrickScar colors={colors} /></Placed>
      <Placed x={width * 0.06} y={horizon} scale={unit * 0.9}><Door colors={colors} /></Placed>
      <Placed x={width * 0.23} y={horizon - 146 * unit} scale={unit * 0.87}><Board colors={colors} /></Placed>
      <Placed x={width * 0.82} y={horizon - 181 * unit} scale={unit * 0.84}><Shelves colors={colors} /></Placed>
      <Placed x={focus.x} y={windowY} scale={unit * 0.88}><PalaceWindow colors={colors} /></Placed>
    </>
  );
};

const Floor: FC<SchoolLayer> = (layer) => {
  const { width, unit, height, colors, backdrop } = layer;
  const { horizon } = backdrop;
  return (
    <>
      <Fill id="school-floor" layer={layer} from={horizon} stops={[[0, colors.floorFar], [1, colors.floor]]} />
      <FloorLines layer={layer} color={colors.seam} count={11} opacity={0.23} />
      <FloorRows layer={layer} color={colors.seam} count={6} opacity={0.18} />
      <path d={`M ${width * 0.51} ${horizon} h ${112 * unit} l ${174 * unit} ${height - horizon} h ${-174 * unit} Z`} fill={colors.light} opacity={0.13} />
    </>
  );
};

const Empty: FC = () => null;

export const workshopSchool: VectorBackgroundModel<SchoolColors> = { layers: [Wall, Floor, Empty] };
