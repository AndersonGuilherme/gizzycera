import type { FC } from 'react';
import { GrainHeap, HungTools, Ladder, type ShedColors, StoreSacks } from './grainShedParts.tsx';
import { Ceiling } from './medievalParts.tsx';
import { ChalkShape, Fill, Placed } from './parts.tsx';
import { FloorRows, spread } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Layer = LayerProps<ShedColors>;

const Planks: FC<Layer> = ({ width, unit, colors, backdrop: { horizon } }) => (
  <path d={spread(21, -width * 0.1, width * 1.1).map((x, index) => `M ${x} 0 l ${(index % 4 - 2) * unit} ${horizon}`).join(' ')}
    stroke={colors.seam} strokeWidth={2.7 * unit} opacity={0.33} />
);

const BarnDoor: FC<Layer> = ({ colors, width, unit, backdrop: { horizon } }) => (
  <Placed x={width * 0.51} y={horizon} scale={unit}>
    <ChalkShape path="M -140 0 V -304 H 140 V 0 Z" fill={colors.door} chalk={{ seed: 'shed-door', width: 9, color: colors.beam }} />
    <path d="M -132 -294 H 121 L 112 -104 H -129 Z" fill={colors.daylight} />
    <path d="M -130 -166 Q -55 -202 10 -178 Q 61 -156 117 -174 L 112 -104 H -129 Z" fill={colors.wall} opacity={0.78} />
    <path d="M -138 0 V -300 L -194 -257 V -25 Z M 140 0 V -300 L 196 -255 V -24 Z" fill={colors.timber} stroke={colors.beam} strokeWidth={5} />
    <path d="M -181 -239 L -150 -259 M -179 -73 L -149 -38 M 181 -237 L 151 -259 M 180 -73 L 151 -39" stroke={colors.seam} strokeWidth={6} />
  </Placed>
);

const Back: FC<Layer> = (layer) => {
  const { width, unit, colors, backdrop: { horizon } } = layer;
  return (
    <>
      <Fill id="shed-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <Planks {...layer} />
      <Ceiling layer={layer} boards={colors.timber} beam={colors.beam} seed="shed-rafters" />
      <path d={`M ${width * 0.12} 0 V ${horizon} M ${width * 0.88} 0 V ${horizon}`} stroke={colors.beam} strokeWidth={25 * unit} />
      <BarnDoor {...layer} />
      <Placed x={width * 0.2} y={horizon - 420 * unit} scale={unit * 0.9}><HungTools colors={colors} /></Placed>
      <Placed x={width * 0.8} y={horizon} scale={unit * 0.9}><Ladder colors={colors} /></Placed>
    </>
  );
};

const Middle: FC<Layer> = (layer) => {
  const { width, unit, colors, backdrop: { horizon } } = layer;
  return (
    <>
      <Fill id="shed-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={horizon} />
      <FloorRows layer={layer} color={colors.seam} count={7} opacity={0.3} />
      <path d={`M ${width * 0.51 - 126 * unit} ${horizon} h ${250 * unit} L ${width * 0.7} ${horizon + 244 * unit} H ${width * 0.39} Z`} fill={colors.daylight} opacity={0.22} />
      <Placed x={width * 0.16} y={horizon + 65 * unit} scale={unit}><StoreSacks colors={colors} /></Placed>
      <Placed x={width * 0.84} y={horizon + 48 * unit} scale={unit * 0.77}><StoreSacks colors={colors} /></Placed>
      <Placed x={width * 0.8} y={horizon + 70 * unit} scale={unit * 0.7}><GrainHeap colors={colors} /></Placed>
      <Placed x={width * 0.09} y={horizon + 157 * unit} scale={unit * 0.58}><GrainHeap colors={colors} /></Placed>
    </>
  );
};

export const grainShed: VectorBackgroundModel<ShedColors> = { layers: [Back, Middle, () => null] };
