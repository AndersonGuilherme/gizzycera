import type { FC } from 'react';
import { CornerStones, type DitchColors, LaneWindow, OpenDitch, Plank, SideDoor } from './ditchLaneParts.tsx';
import { Courses, Patches } from './medievalParts.tsx';
import { Fill, Placed } from './parts.tsx';
import { CornerProps, FloorRows } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Layer = LayerProps<DitchColors>;

// The ditch lane of Bologna, 1250, Gizzy style: a narrow earth street between a brick house (left) and a plastered one
// (right), the open ditch running along the left wall under a plank footbridge, small shuttered windows, a far house
// with a family tower over it, and the doorway with its stone threshold on the right side, the ground before it clear
// for the bowl. The stage centre stays clear.

// Windows along each house front: share of the way from the near edge to the far end, and height share on the wall.
const WINDOWS = [[0.12, 0.66], [0.45, 0.7], [0.7, 0.64]] as const;

// A spot on a house front in perspective: `depth` from the near edge (0) to the far end (1), `up` from the base (0) to the eaves (1).
function onFront({ width, unit, backdrop: { horizon } }: Layer, depth: number, up: number) {
  const base = horizon + 138 * unit * (1 - depth);
  const top = horizon - 615 * unit + 370 * unit * depth;
  return { x: -width * 0.1 + width * 0.47 * depth, y: base - (base - top) * up, scale: (base - top) / (753 * unit) };
}

const Facades: FC<Layer> = ({ width, unit, backdrop: { horizon }, colors }) => {
  const left = width * 0.37;
  const right = width * 0.61;
  const farTop = horizon - 245 * unit;
  const nearTop = horizon - 615 * unit;
  return (
    <>
      <path d={`M ${width * 0.43} ${horizon - 200 * unit} V ${horizon - 520 * unit} h ${44 * unit} V ${horizon - 200 * unit} Z M ${width * 0.428} ${horizon - 520 * unit} h ${52 * unit} v ${-16 * unit} h ${-52 * unit} Z`} fill={colors.tile} opacity={0.75} />
      <path d={[440, 360, 280].map((up) => `M ${width * 0.43 + 17 * unit} ${horizon - up * unit} h ${10 * unit} v ${22 * unit} h ${-10 * unit} Z`).join(' ')} fill={colors.doorShade} opacity={0.7} />
      <path d={`M ${width * 0.32} ${horizon} v ${-191 * unit} l ${width * 0.15} ${-70 * unit} ${width * 0.15} ${70 * unit} V ${horizon} Z`} fill={colors.renderShade} />
      <path d={`M ${-width * 0.1} ${nearTop} L ${left} ${farTop} V ${horizon} L ${-width * 0.1} ${horizon + 138 * unit} Z`} fill={colors.brick} />
      <path d={`M ${width * 1.1} ${nearTop} L ${right} ${farTop} V ${horizon} L ${width * 1.1} ${horizon + 138 * unit} Z`} fill={colors.plaster} />
      <path d={`M ${-width * 0.1} ${nearTop} L ${left} ${farTop} M ${width * 1.1} ${nearTop} L ${right} ${farTop}`} stroke={colors.tile} strokeWidth={16 * unit} />
      <path d={`M ${right} ${horizon - 24 * unit} L ${width * 1.1} ${horizon + 95 * unit} L ${width * 1.1} ${horizon + 138 * unit} L ${right} ${horizon} Z`} fill={colors.renderShade} />
    </>
  );
};

const Back: FC<Layer> = (layer) => {
  const { width, unit, backdrop: { horizon }, colors } = layer;
  return (
    <>
      <Fill id="ditch-sky" layer={layer} stops={[[0, colors.sky], [1, colors.haze]]} to={horizon} />
      <Fill id="ditch-earth" layer={layer} stops={[[0, colors.dirtFar], [1, colors.dirt]]} from={horizon} />
      <FloorRows layer={layer} color={colors.bank} count={7} opacity={0.26} />
      <Facades {...layer} />
      <Patches layer={layer} span={[horizon - 192 * unit, horizon]} tones={[colors.haze, colors.renderShade]} />
      <svg x={0} y={horizon - 122 * unit} width={width * 0.29} height={122 * unit} overflow="hidden">
        <Courses layer={layer} span={[0, 133 * unit]} size={32} color={colors.renderShade} />
      </svg>
    </>
  );
};

const Windows: FC<Layer> = (layer) => (
  <>
    {WINDOWS.map(([depth, up]) => {
      const spot = onFront(layer, depth, up);
      return (
        <g key={depth}>
          <Placed x={spot.x} y={spot.y} scale={layer.unit * spot.scale}><LaneWindow colors={layer.colors} /></Placed>
          <Placed x={layer.width - spot.x} y={spot.y} scale={layer.unit * spot.scale}><LaneWindow colors={layer.colors} /></Placed>
        </g>
      );
    })}
  </>
);

const Middle: FC<Layer> = (layer) => {
  const { width, unit, backdrop: { horizon }, colors } = layer;
  return (
    <>
      <Windows {...layer} />
      <OpenDitch {...layer} />
      <Placed x={width * 0.36} y={horizon + 28 * unit} scale={unit * 0.3}><Plank colors={colors} /></Placed>
      <Placed x={width * 0.84} y={horizon + 81 * unit} scale={unit * 0.85}><SideDoor colors={colors} /></Placed>
    </>
  );
};

const Front: FC<Layer> = (layer) => <CornerProps layer={layer}><CornerStones colors={layer.colors} /></CornerProps>;

export const ditchLane: VectorBackgroundModel<DitchColors> = { layers: [Back, Middle, Front] };
