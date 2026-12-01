import type { FC } from 'react';
import { ChalkBox, Placed } from './parts.tsx';
import { spread } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'bologna-street'>;

// The family towers of Bologna, Gizzy style: slender brick shafts (about 1 wide to 12 tall), brick courses, small
// windows, putlog holes left by the scaffolding and a crenellated or a plain top. Made-up towers, one clearly the
// tallest (as the Asinelli, about 97 m, is in the real skyline).

type TowerTop = 'merlons' | 'cap';
type TowerSpec = readonly [offset: number, tall: number, wide: number, top: TowerTop];

// Far towers in the haze, then the near ones: offset from the center and size in units (scaled with the sky).
const FAR: readonly TowerSpec[] = [[-215, 400, 30, 'cap'], [-100, 360, 28, 'merlons'], [100, 390, 30, 'cap'], [205, 350, 28, 'merlons']];
const NEAR: readonly TowerSpec[] = [
  [-255, 470, 42, 'merlons'], [-160, 410, 38, 'cap'], [-48, 620, 52, 'merlons'], [52, 450, 40, 'cap'], [150, 530, 46, 'merlons'], [258, 430, 38, 'cap'],
];

type Shape = Readonly<{ tall: number; wide: number }>;

// Brick courses every 30 units and two putlog holes every 48, up the shaft.
const courses = ({ tall, wide }: Shape) => spread(Math.floor(tall / 30), -tall + 24, -12).map((y) => `M ${-wide / 2 + 3} ${y} H ${wide / 2 - 3}`).join(' ');
const holes = ({ tall, wide }: Shape) => spread(Math.floor(tall / 48), -tall + 40, -30)
  .map((y) => `M ${-wide * 0.3} ${y} h 5 v 5 h -5 Z M ${wide * 0.12} ${y + 14} h 5 v 5 h -5 Z`).join(' ');
// Narrow round-headed windows at three heights.
const windows = ({ tall }: Shape) => [0.22, 0.5, 0.78].map((share) => {
  const y = -tall * share;
  return `M -5 ${y} V ${y - 16} Q 0 ${y - 24} 5 ${y - 16} V ${y} Z`;
}).join(' ');

const merlons = ({ tall, wide }: Shape) => spread(4, -wide / 2 - 2, wide / 2 - 8).map((x) => `M ${x} ${-tall - 6} h 10 v -14 h -10 Z`).join(' ');

const Top: FC<Readonly<{ shape: Shape; top: TowerTop; fill: string }>> = ({ shape, top, fill }) => {
  const { tall, wide } = shape;
  const ledge = <rect x={-wide / 2 - 4} y={-tall - 8} width={wide + 8} height={10} fill={fill} />;
  if (top === 'cap') return <>{ledge}<path d={`M ${-wide / 2 - 2} ${-tall - 8} L ${-wide / 2 + 4} ${-tall - 22} H ${wide / 2 - 4} L ${wide / 2 + 2} ${-tall - 8} Z`} fill={fill} /></>;
  return <>{ledge}<path d={merlons(shape)} fill={fill} /></>;
};

const Tower: FC<Readonly<{ colors: Colors; spec: TowerSpec }>> = ({ colors, spec }) => {
  const [, tall, wide, top] = spec;
  const shape = { tall, wide };
  return (
    <g>
      <ChalkBox x={-wide / 2} y={-tall} width={wide} height={tall + 4} fill={colors.tower} chalk={{ seed: `bologna-tower${spec[0]}`, width: 3 }} />
      <rect x={wide * 0.18} y={-tall} width={wide * 0.32} height={tall} fill={colors.towerShade} opacity={0.75} />
      <path d={courses(shape)} stroke={colors.towerShade} strokeWidth={2} opacity={0.55} />
      <path d={`${holes(shape)} ${windows(shape)}`} fill={colors.towerDark} opacity={0.8} />
      <Top shape={shape} top={top} fill={colors.towerShade} />
    </g>
  );
};

// A hazy tower far away: the silhouette and its top, no details.
const FarTower: FC<Readonly<{ colors: Colors; spec: TowerSpec }>> = ({ colors, spec }) => {
  const [, tall, wide, top] = spec;
  return (
    <g>
      <Top shape={{ tall, wide }} top={top} fill={colors.haze} />
      <rect x={-wide / 2} y={-tall} width={wide} height={tall} fill={colors.haze} />
    </g>
  );
};

// The towers grow with the sky above the horizon (taller in 9:16), but keep their places around the center.
const skyScale = ({ unit, backdrop }: LayerProps<Colors>) => unit * Math.min(1.3, Math.max(0.8, (backdrop.horizon / unit - 50) / 640));

/** The skyline of family towers behind the street, the far ones hazy. */
export const Towers: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const scale = skyScale(layer);
  const at = ([offset]: TowerSpec) => width / 2 + offset * unit;
  return (
    <>
      {FAR.map((spec) => <Placed key={spec[0]} x={at(spec)} y={backdrop.horizon} scale={scale}><FarTower colors={colors} spec={spec} /></Placed>)}
      {NEAR.map((spec) => <Placed key={spec[0]} x={at(spec)} y={backdrop.horizon} scale={scale}><Tower colors={colors} spec={spec} /></Placed>)}
    </>
  );
};
