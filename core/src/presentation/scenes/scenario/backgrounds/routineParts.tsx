import type { FC } from 'react';
import { ChalkBox, ChalkShape, Placed } from './parts.tsx';
import type { LayerProps } from './VectorBackgroundModel.ts';

// Drawing pieces shared by the daily-life backgrounds (kitchen, bathroom, bus stop, town square…). Sizes are in units unless said; every color
// comes in as a prop, so each background still reads its own palette names.

type TilesProps = Readonly<{ layer: LayerProps; top: number; bottom: number; size: number; tile: string; grout: string }>;

/** Square wall tiles across the layer from `top` to `bottom` (video pixels), `size` units each, with their grout. */
export const Tiles: FC<TilesProps> = ({ layer, top, bottom, size, tile, grout }) => {
  const { width, unit } = layer;
  const step = size * unit;
  const columns = Array.from({ length: Math.ceil((width * 1.2) / step) + 1 }, (_empty, index) => -width * 0.1 + index * step);
  const rows = Array.from({ length: Math.floor((bottom - top) / step) + 1 }, (_empty, index) => bottom - index * step);
  const lines = [...columns.map((x) => `M ${x} ${top} V ${bottom}`), ...rows.map((y) => `M ${-width * 0.1} ${y} H ${width * 1.1}`)];
  return (
    <>
      <rect x={-width * 0.1} y={top} width={width * 1.2} height={bottom - top} fill={tile} />
      <path d={lines.join(' ')} stroke={grout} strokeWidth={3 * unit} opacity={0.8} />
      <rect x={-width * 0.1} y={top - 8 * unit} width={width * 1.2} height={10 * unit} fill={grout} />
    </>
  );
};

type WindowProps = Readonly<{ wide: number; high: number; sky: readonly [string, string]; sun: string; frame: string; seed: string }>;

/** A window on a daytime sky (`sky` top and bottom), `wide` × `high` units centered on (0, 0), with a sun and a cross frame. */
export const SkyWindow: FC<WindowProps> = ({ wide, high, sky, sun, frame, seed }) => (
  <g>
    <defs>
      <linearGradient id={`${seed}-sky`} x1={0} y1={0} x2={0} y2={1}>
        <stop offset={0} stopColor={sky[0]} />
        <stop offset={1} stopColor={sky[1]} />
      </linearGradient>
    </defs>
    <rect x={-wide / 2} y={-high / 2} width={wide} height={high} fill={`url(#${seed}-sky)`} />
    <circle cx={wide * 0.22} cy={-high * 0.22} r={Math.min(wide, high) * 0.12} fill={sun} />
    <path d={`M 0 ${-high / 2} V ${high / 2} M ${-wide / 2} 0 H ${wide / 2}`} stroke={frame} strokeWidth={12} />
    <rect x={-wide / 2} y={-high / 2} width={wide} height={high} fill="none" stroke={frame} strokeWidth={16} />
    <ChalkBox x={-wide / 2 - 8} y={-high / 2 - 8} width={wide + 16} height={high + 16} corner={6} chalk={{ seed, width: 5 }} />
    <rect x={-wide / 2 - 24} y={high / 2} width={wide + 48} height={18} rx={5} fill={frame} />
  </g>
);

/** A tap standing on (0, 0) with its spout toward +x. */
export const Faucet: FC<Readonly<{ color: string; seed: string }>> = ({ color, seed }) => (
  <g>
    <ChalkShape path="M -10 0 V -62 Q -10 -86 16 -86 H 46 V -66 H 30 V -70 H 14 Q 10 -70 10 -62 V 0 Z" fill={color} chalk={{ seed, width: 3 }} />
    <rect x={-26} y={-12} width={52} height={12} rx={4} fill={color} />
    <path d="M 0 -86 V -100 M -14 -100 H 14" stroke={color} strokeWidth={8} strokeLinecap="round" />
  </g>
);

type LeafyProps = Readonly<{ leaves: string; leavesDark: string; pot: string; seed: string }>;

/** A leafy plant in a round pot, standing on (0, 0), 300 units tall. */
export const PottedPlant: FC<LeafyProps> = ({ leaves, leavesDark, pot, seed }) => (
  <g>
    {[-55, -25, 5, 35, 65].map((angle, index) => (
      <path key={angle} d="M 0 0 Q 50 -60 26 -170 Q -26 -90 0 0 Z" fill={index % 2 ? leaves : leavesDark} transform={`translate(0 -110) rotate(${angle})`} />
    ))}
    <ChalkShape path="M -70 -120 H 70 L 54 0 H -54 Z" fill={pot} chalk={{ seed, width: 5 }} />
  </g>
);

type BenchProps = Readonly<{ wood: string; shade: string; iron: string; seed: string }>;

/** A slatted bench seen from the front, standing on (0, 0), 320 units wide, on iron legs. */
export const Bench: FC<BenchProps> = ({ wood, shade, iron, seed }) => (
  <g>
    <path d="M -130 0 V -70 M 130 0 V -70 M -120 -84 V -176 M 120 -84 V -176" stroke={iron} strokeWidth={12} strokeLinecap="round" />
    <ChalkBox x={-150} y={-180} width={300} height={30} corner={6} fill={wood} chalk={{ seed: `${seed}-back`, width: 4 }} />
    <rect x={-150} y={-140} width={300} height={22} rx={6} fill={shade} />
    <ChalkBox x={-160} y={-86} width={320} height={26} corner={6} fill={wood} chalk={{ seed: `${seed}-seat`, width: 4 }} />
  </g>
);

type HouseProps = Readonly<{ wall: string; cornice: string; window: string; tall: number; seed: string }>;

// A low house front, 260 units wide and `tall` high, standing on (0, 0) from x = 0: a window per floor and side.
const House: FC<HouseProps> = ({ wall, cornice, window, tall, seed }) => {
  const floors = Array.from({ length: Math.floor(tall / 110) }, (_empty, index) => -80 - index * 110);
  return (
    <g>
      <ChalkBox x={0} y={-tall} width={260} height={tall} fill={wall} chalk={{ seed, width: 4 }} />
      <rect x={-6} y={-tall - 16} width={272} height={22} rx={4} fill={cornice} />
      {floors.map((y) => <path key={y} d={`M 50 ${y} h 50 v 60 h -50 Z M 160 ${y} h 50 v 60 h -50 Z`} fill={window} />)}
    </g>
  );
};

type HousesProps = Readonly<{ layer: LayerProps; base: number; walls: readonly string[]; cornice: string; window: string }>;

/** A row of low houses side by side across the layer, standing on `base` (video pixels), one or two floors high. */
export const Houses: FC<HousesProps> = ({ layer, base, walls, cornice, window }) => {
  const { width, unit } = layer;
  const lots = Array.from({ length: Math.ceil((width * 1.2) / (270 * unit)) + 1 }, (_empty, index) => index);
  return (
    <>
      {lots.map((lot) => (
        <Placed key={lot} x={-width * 0.1 + lot * 270 * unit} y={base} scale={unit}>
          <House wall={walls[lot % walls.length]!} cornice={cornice} window={window} tall={lot % 3 === 1 ? 170 : 250} seed={`house-${lot}`} />
        </Placed>
      ))}
    </>
  );
};
