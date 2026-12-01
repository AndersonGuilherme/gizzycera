import type { FC } from 'react';
import { Basket, Stall, Well } from './bolognaMarket.tsx';
import { StreetWall } from './bolognaPortico.tsx';
import { Towers } from './bolognaTowers.tsx';
import { ChalkShape, Fill, Placed } from './parts.tsx';
import { CornerProps, FloorLines, FloorRows, spread } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'bologna-street'>;

// A street of Bologna in 1250, Gizzy style: brick and plaster houses over a continuous portico on both sides, running
// away to a far row of houses, and over them the skyline of family towers, one clearly the tallest. The well and a
// market stall stand by the porticoes, out of the stage; baskets of produce in the front corners. Made-up buildings.

const CLOUDS = [[0.2, 0.1, 1], [0.58, 0.05, 0.8], [0.86, 0.14, 0.9]] as const;

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  return (
    <>
      <Fill id="bologna-sky" layer={layer} stops={[[0, colors.skyTop], [1, colors.skyBottom]]} to={backdrop.horizon} />
      {CLOUDS.map(([at, y, size]) => (
        <ellipse key={at} cx={width * at} cy={backdrop.horizon * y + 40 * unit} rx={150 * unit * size} ry={28 * unit * size} fill={colors.cloud} opacity={0.75} />
      ))}
      <Towers {...layer} />
    </>
  );
};

// The far end of the street: three narrow houses side by side over their own portico, 600 units wide.
const HOUSES = [[-300, 200, 300], [-100, 200, 330], [100, 200, 290]] as const;

const FarRow: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    {HOUSES.map(([left, wide, tall], index) => (
      <g key={left}>
        <ChalkShape path={`M ${left} 0 V ${-tall} H ${left + wide} V 0 Z`} fill={[colors.rose, colors.ochre, colors.brick][index]} chalk={{ seed: `bologna-far${index}`, width: 3 }} />
        <path d={`M ${left - 6} ${-tall} h ${wide + 12} v -14 h ${-wide - 12} Z`} fill={colors.roof} />
        <path d={spread(3, left + 36, left + wide - 64).map((x) => `M ${x} ${-tall * 0.55} v -34 q 14 -14 28 0 v 34 Z`).join(' ')} fill={colors.towerDark} opacity={0.75} />
      </g>
    ))}
    <path d="M -300 0 V -96 H 300 V 0 Z" fill={colors.arcade} />
    <path d={spread(8, -300, 225).map((x) => `M ${x} -96 h 75 v 96 h -12 v -46 q -25 -36 -51 0 v 46 h -12 Z`).join(' ')} fill={colors.ochre} />
    <path d="M -300 -96 H 300" stroke={colors.stoneShade} strokeWidth={6} />
  </g>
);

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const { horizon } = backdrop;
  return (
    <>
      <Fill id="bologna-paving" layer={layer} stops={[[0, colors.pavingFar], [1, colors.paving]]} from={horizon} />
      <FloorRows layer={layer} color={colors.mortar} count={9} opacity={0.3} />
      <FloorLines layer={layer} color={colors.mortar} count={17} opacity={0.2} />
      <Placed x={width / 2} y={horizon} scale={unit}><FarRow colors={colors} /></Placed>
      <StreetWall layer={layer} tones={[colors.brick, colors.ochre, colors.rose]} seed="bologna-left" />
      <Placed x={width} y={0} scale={1} flip><StreetWall layer={layer} tones={[colors.ochre, colors.rose, colors.brick]} seed="bologna-right" /></Placed>
      <Placed x={width * 0.12} y={horizon + 95 * unit} scale={unit * 0.7}><Well colors={colors} /></Placed>
      <Placed x={width * 0.88} y={horizon + 95 * unit} scale={unit * 0.7}><Stall colors={colors} /></Placed>
    </>
  );
};

const Front: FC<LayerProps<Colors>> = (layer) => <CornerProps layer={layer}><Basket colors={layer.colors} /></CornerProps>;

export const bolognaStreet: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
