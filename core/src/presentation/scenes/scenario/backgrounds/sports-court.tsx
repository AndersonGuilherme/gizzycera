import type { FC } from 'react';
import { ChalkBox, ChalkShape, Fill, Placed } from './parts.tsx';
import { CornerProps, spread } from './sceneryParts.tsx';
import { Tree } from './tree.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'sports-court'>;

// An outdoor neighbourhood court ("quadra"), Gizzy style: trees in the wind behind a chain-link fence on a low wall, a
// blank hoop board over the middle, a green court with a terracotta border and painted lines and, in both front
// corners, a goal with its net; chalk lines on the wall, the board and the goal posts.

// The fence rises this many units over the horizon, on a wall this high; a post every `POST_STEP` units.
const FENCE_HIGH = 380;
const WALL_HIGH = 70;
const POST_STEP = 300;

// The chain-link mesh: crossing diagonals every `step` pixels between the `top` and `bottom` of its band.
function mesh(width: number, [top, bottom]: readonly [number, number], step: number): string {
  const high = bottom - top;
  const starts = Array.from({ length: Math.ceil((width * 1.2 + high) / step) + 1 }, (_empty, index) => -width * 0.1 - high + index * step);
  return starts.map((x) => `M ${x} ${bottom} L ${x + high} ${top} M ${x + high} ${bottom} L ${x} ${top}`).join(' ');
}

const Fence: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const [top, wallTop] = [backdrop.horizon - FENCE_HIGH * unit, backdrop.horizon - WALL_HIGH * unit];
  const posts = Array.from({ length: Math.ceil(width / (POST_STEP * unit)) + 2 }, (_empty, index) => (index - 0.5) * POST_STEP * unit);
  return (
    <>
      <path d={mesh(width, [top, wallTop], 46 * unit)} stroke={colors.fenceWire} strokeWidth={3 * unit} opacity={0.7} fill="none" />
      <path d={`M ${-width * 0.1} ${top} H ${width * 1.1}`} stroke={colors.fencePost} strokeWidth={10 * unit} />
      <path d={posts.map((x) => `M ${x} ${top - 10 * unit} V ${wallTop}`).join(' ')} stroke={colors.fencePost} strokeWidth={14 * unit} strokeLinecap="round" />
      <ChalkBox x={-width * 0.1} y={wallTop} width={width * 1.2} height={WALL_HIGH * unit} fill={colors.wall} chalk={{ seed: 'court-wall', width: 4 * unit }} />
      <rect x={-width * 0.1} y={backdrop.horizon - 16 * unit} width={width * 1.2} height={16 * unit} fill={colors.wallShade} />
    </>
  );
};

// The blank hoop board on its pole, centered on (0, 0) with the pole down to `drop` units below: no marks, no logo.
const Hoop: FC<Readonly<{ colors: Colors; drop: number }>> = ({ colors, drop }) => (
  <g>
    <rect x={-12} y={60} width={24} height={Math.max(drop - 60, 0)} fill={colors.fencePost} />
    <ChalkBox x={-110} y={-70} width={220} height={140} corner={8} fill={colors.board} chalk={{ seed: 'court-board', width: 4 }} />
    <rect x={-40} y={-10} width={80} height={56} fill="none" stroke={colors.hoop} strokeWidth={6} />
    <ellipse cx={0} cy={66} rx={46} ry={10} fill="none" stroke={colors.hoop} strokeWidth={8} />
    <path d="M -44 70 L -28 120 M -16 74 L -10 124 M 16 74 L 10 124 M 44 70 L 28 120 M -28 120 H 28" stroke={colors.net} strokeWidth={4} fill="none" />
  </g>
);

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, sway, backdrop } = layer;
  const { horizon, focus } = backdrop;
  const tree = (at: number, index: number) => (
    <Placed key={at} x={width * at} y={horizon - WALL_HIGH * unit} scale={unit * (0.7 + (index % 2) * 0.15)}>
      <Tree trunk={colors.trunk} leaves={colors.leaves} shade={colors.leavesShade} height={620} seed={`court-tree${index}`} sway={sway} />
    </Placed>
  );
  return (
    <>
      <Fill id="court-sky" layer={layer} stops={[[0, colors.skyTop], [1, colors.skyBottom]]} to={horizon} />
      {spread(5, 0.04, 0.96).map(tree)}
      <Fence {...layer} />
      <Placed x={focus.x} y={focus.y} scale={unit}><Hoop colors={colors} drop={(horizon - focus.y) / unit} /></Placed>
    </>
  );
};

// The painted lines: the far side line, the middle line with its circle and the two goal areas at the sides.
const CourtLines: FC<LayerProps<Colors>> = ({ colors, width, height, unit, backdrop }) => {
  const far = backdrop.horizon + 24 * unit;
  const middle = (far + height) / 2;
  const area = (x: number) => `M ${x - 320 * unit} ${far} A ${320 * unit} ${150 * unit} 0 0 0 ${x + 320 * unit} ${far}`;
  const lines = [`M ${-width * 0.1} ${far} H ${width * 1.1}`, `M ${width / 2} ${far} V ${height * 1.1}`, area(0), area(width)];
  return (
    <g stroke={colors.courtLine} strokeWidth={8 * unit} fill="none" opacity={0.9}>
      <path d={lines.join(' ')} />
      <ellipse cx={width / 2} cy={middle} rx={230 * unit} ry={70 * unit} />
    </g>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, height, unit, backdrop } = layer;
  return (
    <>
      <rect x={-width * 0.1} y={backdrop.horizon} width={width * 1.2} height={height * 1.1 - backdrop.horizon} fill={colors.border} />
      <Fill id="court-floor" layer={layer} stops={[[0, colors.courtFar], [1, colors.court]]} from={backdrop.horizon + 14 * unit} />
      <CourtLines {...layer} />
    </>
  );
};

// The goal seen from the side of the court, its mouth toward +x: the near post, the far post, the crossbar and the
// net reaching back toward the frame's edge.
const Goal: FC<Readonly<{ colors: Colors }>> = ({ colors }) => {
  const verticals = spread(8, -130, 130).map((x) => `M ${x} ${-20 - ((x + 130) / 260) * 10} V ${-330 - ((x + 130) / 260) * 50}`);
  const rows = spread(9, -40, -320).map((y) => `M -130 ${y} H 130`);
  return (
    <g>
      <path d="M 150 -380 L -130 -330 V -10 L 150 0 Z" fill={colors.net} opacity={0.3} />
      <path d={[...verticals, ...rows].join(' ')} stroke={colors.net} strokeWidth={4} opacity={0.85} />
      <path d="M 110 -100 V -420 L 150 -380" stroke={colors.goalShade} strokeWidth={18} strokeLinecap="round" fill="none" />
      <ChalkShape path="M 140 0 V -390 H 160 V 0 Z" fill={colors.goal} chalk={{ seed: 'court-goal-post', width: 4 }} />
      <ChalkShape path="M 150 -392 L -130 -342 V -324 L 150 -372 Z" fill={colors.goal} chalk={{ seed: 'court-goal-bar', width: 4 }} />
      <path d="M -130 -330 V 0" stroke={colors.goalShade} strokeWidth={10} strokeLinecap="round" />
    </g>
  );
};

const Front: FC<LayerProps<Colors>> = (layer) => <CornerProps layer={layer}><Goal colors={layer.colors} /></CornerProps>;

export const sportsCourt: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
