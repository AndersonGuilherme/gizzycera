import type { FC } from 'react';
import { Ceiling, ceilingLine, Patches } from './medievalParts.tsx';
import { Fill, Placed } from './parts.tsx';
import { CornerProps, FloorLines, FloorRows } from './sceneryParts.tsx';
import { ArchedWindow, Bench, Bookcase, CopyDesk, PinBoard } from './studyParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'medieval-study'>;

// A study room of a Bologna school in 1250, Gizzy style: plastered walls over a wooden wainscot, a beamed ceiling, a
// tall arched window on the left, the board for the result sheets behind the characters, a bookcase with books and
// rolled parchments on the right, the copying desk under the window and school benches in the front corners.

// The wooden wainscot along the bottom of the wall, with its panels.
const Wainscot: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const top = backdrop.horizon - 110 * unit;
  const panels = Array.from({ length: Math.ceil(width / (120 * unit)) + 1 }, (_empty, index) => `M ${index * 120 * unit} ${top + 16 * unit} V ${backdrop.horizon}`);
  return (
    <>
      <rect x={-width * 0.1} y={top} width={width * 1.2} height={110 * unit} fill={colors.panel} />
      <path d={`M ${-width * 0.1} ${top} H ${width * 1.1} ${panels.join(' ')}`} stroke={colors.wood} strokeWidth={8 * unit} />
    </>
  );
};

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const { horizon, focus } = backdrop;
  return (
    <>
      <Fill id="study-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <Patches layer={layer} span={[ceilingLine(layer), horizon]} tones={[colors.light, colors.wallTop]} />
      <Wainscot {...layer} />
      <Ceiling layer={layer} boards={colors.ceiling} beam={colors.wood} seed="study-beam" />
      <Placed x={Math.max(width * 0.14, 150 * unit)} y={horizon - 400 * unit} scale={unit * 0.9}><ArchedWindow colors={colors} /></Placed>
      <Placed x={focus.x} y={focus.y} scale={unit * 0.85}><PinBoard colors={colors} /></Placed>
    </>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  return (
    <>
      <Fill id="study-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={backdrop.horizon} />
      <FloorLines layer={layer} color={colors.seam} opacity={0.28} />
      <FloorRows layer={layer} color={colors.seam} count={5} opacity={0.12} />
      <Placed x={Math.min(width * 0.86, width - 170 * unit)} y={backdrop.horizon + 10 * unit} scale={unit * 0.85}><Bookcase colors={colors} /></Placed>
      <Placed x={Math.max(width * 0.13, 150 * unit)} y={backdrop.horizon + 50 * unit} scale={unit * 0.8}><CopyDesk colors={colors} /></Placed>
    </>
  );
};

const Front: FC<LayerProps<Colors>> = (layer) => <CornerProps layer={layer}><Bench colors={layer.colors} /></CornerProps>;

export const medievalStudy: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
