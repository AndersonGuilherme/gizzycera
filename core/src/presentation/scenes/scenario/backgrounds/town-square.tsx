import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Fill, Glow, Placed } from './parts.tsx';
import { Bench, Houses } from './routineParts.tsx';
import { CornerProps, spread } from './sceneryParts.tsx';
import { Tree } from './tree.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'town-square'>;

// A town square with a wavy pavement walk ("calçadão"), Gizzy style: low houses behind, trees in the wind, a round
// fountain behind the characters, benches and lampposts on the pavement and flower beds in front; chalk lines on the
// stone and the wood.

// The fountain on (0, 0): a round basin and a column `tall` units high up to a bowl with its water, drawn in units.
const Fountain: FC<Readonly<{ colors: Colors; tall: number }>> = ({ colors, tall }) => (
  <g>
    <ChalkBox x={-22} y={-tall + 20} width={44} height={Math.max(tall - 100, 0)} fill={colors.stoneShade} chalk={{ seed: 'square-column', width: 4 }} />
    <path d={`M -100 ${-tall + 8} q -30 20 -36 60 M 100 ${-tall + 8} q 30 20 36 60`} stroke={colors.water} strokeWidth={10} strokeLinecap="round" fill="none" opacity={0.7} />
    <ChalkShape path={`M -110 ${-tall} H 110 Q 90 ${-tall + 56} 0 ${-tall + 56} Q -90 ${-tall + 56} -110 ${-tall} Z`} fill={colors.stone} chalk={{ seed: 'square-bowl', width: 4 }} />
    <path d={`M 0 ${-tall - 10} Q -50 ${-tall - 80} -96 ${-tall + 2} M 0 ${-tall - 10} Q 50 ${-tall - 80} 96 ${-tall + 2} M 0 ${-tall} V ${-tall - 70}`} stroke={colors.waterLight} strokeWidth={8} strokeLinecap="round" fill="none" />
    <ChalkShape path="M -210 0 V -80 H 210 V 0 Z" fill={colors.stone} chalk={{ seed: 'square-basin', width: 5 }} />
    <ellipse cx={0} cy={-84} rx={200} ry={18} fill={colors.water} />
    <path d="M -150 -86 H -60 M 40 -82 H 140" stroke={colors.waterLight} strokeWidth={6} strokeLinecap="round" />
    <path d="M -210 -40 H 210" stroke={colors.stoneShade} strokeWidth={8} />
  </g>
);

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, sway, backdrop } = layer;
  const { horizon, focus } = backdrop;
  const tall = (horizon - focus.y) / unit;
  const tree = (at: number) => (
    <Placed x={width * at} y={horizon} scale={unit * 0.9}><Tree trunk={colors.trunk} leaves={colors.leaves} shade={colors.leavesShade} height={560} seed={`square-tree${at}`} sway={sway} /></Placed>
  );
  return (
    <>
      <Fill id="square-sky" layer={layer} stops={[[0, colors.skyTop], [1, colors.skyBottom]]} to={horizon} />
      <Houses layer={layer} base={horizon} walls={[colors.houseA, colors.houseB, colors.houseC]} cornice={colors.cornice} window={colors.houseWindow} />
      {tree(0.1)}
      {tree(0.9)}
      <Glow id="square-fountain-glow" x={focus.x} y={focus.y} radius={300 * unit} color={colors.fountainGlow} opacity={0.45} />
      <Placed x={focus.x} y={horizon} scale={unit}><Fountain colors={colors} tall={tall} /></Placed>
    </>
  );
};

// One wavy ribbon across the layer at `y`: crests every `step` pixels, `size` pixels high and thick.
function ribbon(width: number, y: number, size: number): string {
  const step = size * 5;
  const starts = Array.from({ length: Math.ceil((width * 1.2) / step) + 1 }, (_empty, index) => -width * 0.1 + index * step);
  const end = starts.at(-1)! + step;
  const top = starts.map((x) => `Q ${x + step / 4} ${y - size} ${x + step / 2} ${y} T ${x + step} ${y}`);
  const bottom = [...starts].reverse().map((x) => `Q ${x + (3 * step) / 4} ${y + 2 * size} ${x + step / 2} ${y + size} T ${x} ${y + size}`);
  return `M ${starts[0]} ${y} ${top.join(' ')} L ${end} ${y + size} ${bottom.join(' ')} Z`;
}

// The pavement walk: light stone with black wavy ribbons that widen toward the viewer.
const Pavement: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, height, unit, backdrop } = layer;
  const depth = height * 1.1 - backdrop.horizon;
  const rows = spread(9, 0.04, 1).map((share) => [backdrop.horizon + depth * share * share, (8 + 26 * share) * unit] as const);
  return (
    <>
      <rect x={-width * 0.1} y={backdrop.horizon} width={width * 1.2} height={depth} fill={colors.pavement} />
      <path d={rows.map(([y, size]) => ribbon(width, y, size)).join(' ')} fill={colors.wave} opacity={0.88} />
    </>
  );
};

// A lamppost standing on (0, 0) with its lantern and a soft light, drawn in units.
const Lamppost: FC<Readonly<{ colors: Colors; seed: string }>> = ({ colors, seed }) => (
  <g>
    <Glow id={`${seed}-light`} x={0} y={-640} radius={170} color={colors.lamp} opacity={0.5} />
    <ChalkBox x={-10} y={-600} width={20} height={600} fill={colors.iron} chalk={{ seed, width: 4 }} />
    <rect x={-30} y={-24} width={60} height={24} rx={6} fill={colors.iron} />
    <ChalkDisc x={0} y={-640} radius={40} fill={colors.lamp} chalk={{ seed: `${seed}-globe`, width: 4 }} />
    <path d="M -24 -682 H 24 L 0 -700 Z" fill={colors.iron} />
  </g>
);

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const floor = backdrop.horizon + 30 * unit;
  return (
    <>
      <Pavement {...layer} />
      {[0.2, 0.8].map((at) => <Placed key={at} x={width * at} y={floor} scale={unit * 0.9}><Bench wood={colors.bench} shade={colors.benchShade} iron={colors.iron} seed={`square-bench${at}`} /></Placed>)}
      {[0.33, 0.67].map((at) => <Placed key={at} x={width * at} y={floor} scale={unit * 0.8}><Lamppost colors={colors} seed={`square-lamp${at}`} /></Placed>)}
    </>
  );
};

// A flower bed with a stone border; its inner side on +x.
const FlowerBed: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkShape path="M -220 -120 Q -40 -250 160 -120 Z" fill={colors.grass} chalk={{ seed: 'square-bed', width: 4 }} />
    {[[-150, -150], [-90, -190], [-20, -205], [50, -185], [110, -150], [-50, -150], [30, -140]].map(([x, y], index) => (
      <circle key={`${x}${y}`} cx={x} cy={y} r={18} fill={index % 2 ? colors.flowerLight : colors.flower} />
    ))}
    <ChalkBox x={-230} y={-124} width={400} height={124} corner={10} fill={colors.bed} chalk={{ seed: 'square-bed-border', width: 5 }} />
  </g>
);

const Front: FC<LayerProps<Colors>> = (layer) => <CornerProps layer={layer}><FlowerBed colors={layer.colors} /></CornerProps>;

export const townSquare: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
