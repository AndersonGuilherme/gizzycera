import type { FC } from 'react';
import { ChalkShape } from './parts.tsx';
import { spread } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'bologna-street'>;

// The street wall of Bologna, Gizzy style: a row of brick and plaster house fronts whose ground floor is one continuous
// portico (round arches on columns, the covered walk with its shop doors behind), drawn on the left side in video
// pixels, running from past the frame's edge toward the far end beside the stage; the right side mirrors it.

type Wall = Readonly<{ near: number; far: number; bases: readonly [number, number]; tops: readonly [number, number] }>;
type Spot = Readonly<{ x: number; base: number; top: number }>;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

function wallOf({ width, unit, backdrop }: LayerProps<Colors>): Wall {
  const { horizon } = backdrop;
  return { near: -0.04 * width, far: width / 2 - Math.min(300 * unit, 0.24 * width), bases: [horizon + 120 * unit, horizon], tops: [horizon - 760 * unit, horizon - 330 * unit] };
}

const spotOf = (wall: Wall, share: number): Spot => ({ x: mix(wall.near, wall.far, share), base: mix(...wall.bases, share), top: mix(...wall.tops, share) });
// A height on the wall at a spot: 0 at the base, 1 at the eaves.
const level = (spot: Spot, share: number) => spot.base - (spot.base - spot.top) * share;
const between = (from: Spot, to: Spot): Spot => ({ x: (from.x + to.x) / 2, base: (from.base + to.base) / 2, top: (from.top + to.top) / 2 });

// Six bays, foreshortened toward the far end; three houses of two bays each, their eaves at slightly different heights.
const BAYS = 6;
const bays = (wall: Wall): Spot[] => spread(BAYS + 1, 0, 1).map((depth) => spotOf(wall, depth / (depth + 0.4 * (1 - depth))));
const LIFTS = [0, 0.07, -0.04] as const;
const ARCADE = 0.36;
const SPRING = 0.24;

// A band of the wall from `from` to `to` between two heights (shares of the wall).
const band = (from: Spot, to: Spot, [low, high]: readonly [number, number]) =>
  `M ${from.x} ${level(from, high)} L ${to.x} ${level(to, high)} L ${to.x} ${level(to, low)} L ${from.x} ${level(from, low)} Z`;

// The round arch of a bay, from column to column, with the wall over it up to the arcade's top.
function arch(from: Spot, to: Spot): string {
  const [left, right] = [from.x + column(from), to.x - column(to)];
  const [springs, apex] = [[level(from, SPRING), level(to, SPRING)] as const, level(between(from, to), ARCADE - 0.05)];
  const control = (8 * apex - springs[0] - springs[1]) / 6;
  return `M ${left} ${level(from, ARCADE)} L ${right} ${level(to, ARCADE)} L ${right} ${springs[1]} C ${right} ${control} ${left} ${control} ${left} ${springs[0]} Z`;
}
const column = (spot: Spot) => (spot.base - spot.top) * 0.035;
const pillar = (spot: Spot) => `M ${spot.x - column(spot)} ${spot.base} V ${level(spot, ARCADE)} H ${spot.x + column(spot)} V ${spot.base} Z`;
const capital = (spot: Spot) => `M ${spot.x - column(spot) * 1.5} ${level(spot, SPRING + 0.02)} V ${level(spot, SPRING)} H ${spot.x + column(spot) * 1.5} V ${level(spot, SPRING + 0.02)} Z`;

// A shop door in the shade of the portico, at the middle of a bay; every other one is open and lit.
function door(from: Spot, to: Spot): string {
  const [middle, half] = [between(from, to), (to.x - from.x) * 0.17];
  return `M ${middle.x - half} ${middle.base} V ${level(middle, 0.16)} H ${middle.x + half} V ${middle.base} Z`;
}
// The windows over a bay: a round-headed one on the first floor and a small square one under the eaves.
function windows(from: Spot, to: Spot): string {
  const [middle, half] = [between(from, to), (to.x - from.x) * 0.11];
  const [bottom, top] = [level(middle, 0.52), level(middle, 0.66)];
  const [low, high] = [level(middle, 0.77), level(middle, 0.85)];
  return `M ${middle.x - half} ${bottom} V ${top + half} Q ${middle.x} ${top - half * 0.6} ${middle.x + half} ${top + half} V ${bottom} Z `
    + `M ${middle.x - half * 0.7} ${low} V ${high} H ${middle.x + half * 0.7} V ${low} Z`;
}

const pairs = (spots: readonly Spot[]) => spots.slice(1).map((to, index) => [spots[index]!, to] as const);

type FrontsProps = Readonly<{ layer: LayerProps<Colors>; tones: readonly [string, string, string]; seed: string }>;

// The three house fronts over the portico, each with its terracotta eaves.
const Fronts: FC<FrontsProps & { spots: readonly Spot[] }> = ({ layer, tones, seed, spots }) => (
  <>
    {LIFTS.map((lift, house) => {
      const [from, to] = [spots[house * 2]!, spots[house * 2 + 2]!];
      return (
        <g key={lift}>
          <ChalkShape path={band(from, to, [ARCADE, 1 + lift])} fill={tones[house]} chalk={{ seed: `${seed}-house${house}`, width: 4 * layer.unit }} />
          <ChalkShape path={band(from, to, [1 + lift, 1.05 + lift])} fill={layer.colors.roof} chalk={{ seed: `${seed}-eaves${house}`, width: 3 * layer.unit }} />
        </g>
      );
    })}
  </>
);

// The covered walk: its shade, the shop doors, the arches on their columns and the stone band over them.
const Arcade: FC<FrontsProps & { spots: readonly Spot[] }> = ({ layer, tones, seed, spots }) => {
  const { colors, unit } = layer;
  const [first, last] = [spots[0]!, spots.at(-1)!];
  return (
    <>
      <path d={band(first, last, [0, ARCADE])} fill={colors.arcade} />
      {pairs(spots).map(([from, to], index) => <path key={from.x} d={door(from, to)} fill={index % 2 ? colors.doorway : colors.towerDark} opacity={index % 2 ? 0.75 : 0.5} />)}
      {pairs(spots).map(([from, to], index) => <ChalkShape key={from.x} path={arch(from, to)} fill={tones[Math.floor(index / 2)]} chalk={{ seed: `${seed}-arch${index}`, width: 3 * unit }} />)}
      <path d={spots.map(pillar).join(' ')} fill={tones[0]} />
      <path d={`${spots.map(capital).join(' ')} ${band(first, last, [ARCADE - 0.015, ARCADE + 0.015])}`} fill={colors.stoneShade} />
    </>
  );
};

/** The left street wall of houses over a continuous portico (the right one is the same, mirrored, with other `tones`). */
export const StreetWall: FC<FrontsProps> = (props) => {
  const { layer } = props;
  const spots = bays(wallOf(layer));
  const [first, last] = [spots[0]!, spots.at(-1)!];
  const courses = spread(5, 0.46, 0.94).map((share) => `M ${first.x} ${level(first, share)} L ${last.x} ${level(last, share)}`).join(' ');
  return (
    <>
      <Fronts {...props} spots={spots} />
      <path d={courses} stroke={layer.colors.mortar} strokeWidth={2 * layer.unit} opacity={0.16} fill="none" />
      <path d={pairs(spots).map(([from, to]) => windows(from, to)).join(' ')} fill={layer.colors.towerDark} opacity={0.8} />
      <Arcade {...props} spots={spots} />
    </>
  );
};
