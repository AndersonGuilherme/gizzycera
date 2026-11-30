import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Fill, Placed } from './parts.tsx';
import { Bench, Houses } from './routineParts.tsx';
import { CornerProp, FloorLines, FloorRows } from './sceneryParts.tsx';
import { Tree } from './tree.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'bus-stop'>;

// A bus stop on a city sidewalk, Gizzy style: a shelter with a bench and a blank board behind the characters, the
// street and its curb behind it, low houses across the street, a tree in the wind and a pole with a blank sign; chalk
// lines on the shelter. No line number, no name, no ad.

// The street runs this many units above the horizon (its far side) down to the curb.
const STREET_TOP = 150;
const CURB = 46;

// The shelter, standing on (0, 0): two posts, a glass back, the roof, the bench and a blank board at its right end.
const Shelter: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <rect x={-270} y={-410} width={540} height={330} rx={6} fill={colors.glass} opacity={0.55} />
    <ChalkBox x={-270} y={-410} width={540} height={330} corner={6} chalk={{ seed: 'stop-glass', width: 4 }} />
    <path d="M -270 -250 H 270" stroke={colors.frame} strokeWidth={6} opacity={0.5} />
    <ChalkBox x={150} y={-380} width={110} height={270} corner={6} fill={colors.frame} chalk={{ seed: 'stop-board-frame', width: 3 }} />
    <rect x={162} y={-368} width={86} height={246} rx={4} fill={colors.board} />
    <path d="M -284 0 V -440 M 284 0 V -440" stroke={colors.frame} strokeWidth={18} strokeLinecap="round" />
    <ChalkShape path="M -320 -440 H 320 L 300 -480 H -300 Z" fill={colors.roof} chalk={{ seed: 'stop-roof', width: 5 }} />
    <Placed x={-70} y={0} scale={1}><Bench wood={colors.bench} shade={colors.benchShade} iron={colors.frame} seed="stop-bench" /></Placed>
  </g>
);

// The street behind the shelter: asphalt with lane dashes, the curb and the far strip of sidewalk.
const Street: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const [top, curb] = [backdrop.horizon - STREET_TOP * unit, backdrop.horizon - CURB * unit];
  const dashes = Array.from({ length: Math.ceil(width / (160 * unit)) + 1 }, (_empty, index) => index * 160 * unit);
  return (
    <>
      <rect x={-width * 0.1} y={top} width={width * 1.2} height={curb - top} fill={colors.asphalt} />
      <path d={dashes.map((x) => `M ${x} ${(top + curb) / 2} h ${80 * unit}`).join(' ')} stroke={colors.laneMark} strokeWidth={8 * unit} />
      <ChalkBox x={-width * 0.1} y={curb} width={width * 1.2} height={16 * unit} fill={colors.curb} chalk={{ seed: 'stop-curb', width: 3.5 * unit }} />
      <rect x={-width * 0.1} y={curb + 16 * unit} width={width * 1.2} height={(CURB - 16) * unit} fill={colors.sidewalkFar} />
    </>
  );
};

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, unit, backdrop } = layer;
  const top = backdrop.horizon - STREET_TOP * unit;
  return (
    <>
      <Fill id="stop-sky" layer={layer} stops={[[0, colors.skyTop], [1, colors.skyBottom]]} to={top} />
      <Houses layer={layer} base={top} walls={[colors.houseA, colors.houseB]} cornice={colors.cornice} window={colors.houseWindow} />
      <Street {...layer} />
      <Placed x={backdrop.focus.x} y={backdrop.horizon} scale={unit}><Shelter colors={colors} /></Placed>
    </>
  );
};

// The bus stop pole with its blank sign plate, standing on (0, 0).
const SignPole: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M 0 0 V -440" stroke={colors.signPole} strokeWidth={16} strokeLinecap="round" />
    <ChalkBox x={-70} y={-530} width={140} height={100} corner={12} fill={colors.sign} chalk={{ seed: 'stop-sign', width: 4 }} />
    <rect x={-52} y={-512} width={104} height={64} rx={8} fill={colors.board} opacity={0.35} />
  </g>
);

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, sway, backdrop } = layer;
  return (
    <>
      <Fill id="stop-sidewalk" layer={layer} stops={[[0, colors.sidewalkFar], [1, colors.sidewalk]]} from={backdrop.horizon} />
      <FloorRows layer={layer} color={colors.seam} count={6} opacity={0.5} />
      <FloorLines layer={layer} color={colors.seam} count={9} opacity={0.4} />
      <Placed x={width * 0.09} y={backdrop.horizon + 20 * unit} scale={unit * 0.95}><Tree trunk={colors.trunk} leaves={colors.leaves} shade={colors.leavesShade} height={540} seed="stop-tree" sway={sway} /></Placed>
      <Placed x={width * 0.9} y={backdrop.horizon + 30 * unit} scale={unit}><SignPole colors={colors} /></Placed>
    </>
  );
};

// A low bush in a concrete planter; its inner side on +x.
const Planter: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkDisc x={20} y={-190} radius={110} fill={colors.bush} chalk={{ seed: 'stop-bush', width: 5 }} />
    <circle cx={120} cy={-160} r={80} fill={colors.leavesShade} />
    <ChalkBox x={-220} y={-130} width={360} height={130} corner={8} fill={colors.planter} chalk={{ seed: 'stop-planter', width: 5 }} />
  </g>
);

// A plain round litter bin on a post; its inner side on +x.
const Bin: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M 0 0 V -180" stroke={colors.signPole} strokeWidth={18} />
    <ChalkShape path="M -80 -360 H 80 L 66 -170 Q 0 -150 -66 -170 Z" fill={colors.bin} chalk={{ seed: 'stop-bin', width: 4 }} />
    <rect x={-88} y={-372} width={176} height={18} rx={6} fill={colors.frame} />
  </g>
);

const Front: FC<LayerProps<Colors>> = ({ colors, backdrop }) => (
  <>
    <CornerProp corner={backdrop.corners.left}><Planter colors={colors} /></CornerProp>
    <CornerProp corner={backdrop.corners.right} right><Placed x={110} y={0} scale={1}><Bin colors={colors} /></Placed></CornerProp>
  </>
);

export const busStop: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
