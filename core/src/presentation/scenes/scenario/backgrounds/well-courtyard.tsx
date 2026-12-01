import type { FC } from 'react';
import { Courses, Patches } from './medievalParts.tsx';
import { Fill, Placed } from './parts.tsx';
import { CornerProps, FloorLines, FloorRows } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';
import { type CourtyardColors, Gate, HideRack, LeaningShovel, Rooftops, StoneWell, TanneryCanal, Tub, Weeds } from './wellCourtyardParts.tsx';

type Layer = LayerProps<CourtyardColors>;

// A tanners' courtyard in Bologna, 1250, Gizzy style: the stone well off-centre on the left, the tannery canal on the
// right running out of a dark arch in the back wall (ten steps of open paving between them), roofs and a far tower over
// the wall, a plank gate, hides drying on a frame and soaking tubs in the front corners. The stage centre stays clear.

const Back: FC<Layer> = (layer) => {
  const { width, unit, backdrop: { horizon }, colors } = layer;
  const wallTop = horizon - 350 * unit;
  return (
    <>
      <Fill id="courtyard-sky" layer={layer} stops={[[0, colors.sky], [1, colors.dawn]]} to={horizon} />
      <Placed x={width / 2} y={wallTop + 40 * unit} scale={unit}><Rooftops colors={colors} /></Placed>
      <path d={`M ${-width * 0.1} ${wallTop} L ${width * 0.36} ${wallTop + 65 * unit} H ${width * 0.67} L ${width * 1.1} ${wallTop - 34 * unit} V ${horizon} H ${-width * 0.1} Z`} fill={colors.plaster} stroke={colors.roof} strokeWidth={12 * unit} />
      <Patches layer={layer} span={[wallTop + 75 * unit, horizon]} tones={[colors.rim, colors.brick]} />
      <rect x={-width * 0.1} y={horizon - 114 * unit} width={width * 1.2} height={120 * unit} fill={colors.brick} />
      <Courses layer={layer} span={[horizon - 114 * unit, horizon]} size={29} color={colors.mortar} />
      <Placed x={width * 0.56} y={horizon} scale={unit * 0.95}><Gate colors={colors} /></Placed>
      <Placed x={width * 0.78} y={wallTop + 130 * unit} scale={unit}>
        <path d="M -41 58 V 9 Q -41 -36 0 -48 Q 41 -36 41 9 V 58 Z" fill={colors.shadow} />
        <path d="M -44 59 H 44 M -14 -25 V 55 M 14 -25 V 55" stroke={colors.wood} strokeWidth={8} />
      </Placed>
      <Placed x={0} y={horizon} scale={unit}><Weeds colors={colors} width={width / unit} /></Placed>
    </>
  );
};

const Middle: FC<Layer> = (layer) => {
  const { width, unit, ground, backdrop: { horizon }, colors } = layer;
  return (
    <>
      <Fill id="courtyard-paving" layer={layer} stops={[[0, colors.pavingFar], [1, colors.paving]]} from={horizon} />
      <FloorLines layer={layer} color={colors.mortar} count={9} opacity={0.22} />
      <FloorRows layer={layer} color={colors.mortar} count={6} opacity={0.34} />
      <Placed x={width * 0.05} y={horizon + 20 * unit} scale={unit * 0.8}><HideRack colors={colors} /></Placed>
      <TanneryCanal {...layer} />
      <Placed x={width * 0.17} y={ground - 25 * unit} scale={unit * 0.88}><StoneWell colors={colors} /></Placed>
      <Placed x={width * 0.24} y={ground - 29 * unit} scale={unit * 0.74}><LeaningShovel colors={colors} /></Placed>
    </>
  );
};

const Front: FC<Layer> = (layer) => <CornerProps layer={layer}><Tub colors={layer.colors} /></CornerProps>;

export const wellCourtyard: VectorBackgroundModel<CourtyardColors> = { layers: [Back, Middle, Front] };
