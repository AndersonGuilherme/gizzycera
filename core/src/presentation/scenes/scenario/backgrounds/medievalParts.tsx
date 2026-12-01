import type { FC } from 'react';
import { ChalkBox } from './parts.tsx';
import { spread } from './sceneryParts.tsx';
import type { LayerProps } from './VectorBackgroundModel.ts';

// Drawing pieces shared by the medieval interiors (house, workshop, study): the beamed ceiling, the patchy limewash and
// the stone courses. Sizes in units unless said; every color comes in as a prop.

/** Where the ceiling meets the back wall, in video pixels: a thin band in 16:9, a deep one in 9:16. */
export const ceilingLine = ({ height, unit, backdrop }: LayerProps): number => Math.max(backdrop.horizon - 640 * unit, height * 0.08);

type CeilingProps = Readonly<{ layer: LayerProps; boards: string; beam: string; seed: string }>;

// One joist from the wall line (far) to over the frame's top (near), tapering away; `lean` from -1 (left) to 1 (right).
function joist({ layer }: CeilingProps, lean: number): string {
  const { width, height, unit } = layer;
  const [far, near] = [{ x: width / 2 + lean * width * 0.55, y: ceilingLine(layer) }, { x: width / 2 + lean * width * 1.5, y: -height * 0.1 }];
  const [thin, thick] = [10 * unit, 26 * unit];
  return `M ${far.x - thin} ${far.y} L ${near.x - thick} ${near.y} H ${near.x + thick} L ${far.x + thin} ${far.y} Z`;
}

/** The ceiling over the back wall: dark boards, joists running toward the viewer and the main beam along the wall. */
export const Ceiling: FC<CeilingProps> = (props) => {
  const { layer, boards, beam, seed } = props;
  const { width, height, unit } = layer;
  const line = ceilingLine(layer);
  return (
    <>
      <rect x={-width * 0.1} y={-height * 0.1} width={width * 1.2} height={line + height * 0.1} fill={boards} />
      <path d={spread(11, -1, 1).map((lean) => joist(props, lean)).join(' ')} fill={beam} opacity={0.85} />
      <ChalkBox x={-width * 0.1} y={line - 12 * unit} width={width * 1.2} height={36 * unit} fill={beam} chalk={{ seed, width: 5 * unit }} />
    </>
  );
};

// Fixed patches of a limewashed wall (fractions of the wall and size in units): lighter and darker where it wore.
const PATCHES = [[0.08, 0.3, 120], [0.32, 0.62, 90], [0.55, 0.22, 140], [0.7, 0.7, 110], [0.9, 0.4, 130], [0.45, 0.85, 80]] as const;

/** Soft patches on a plastered wall between `top` and `bottom` (video pixels), in `light` and `dark` alternately. */
export const Patches: FC<Readonly<{ layer: LayerProps; span: readonly [number, number]; tones: readonly [string, string] }>> = ({ layer, span, tones }) => (
  <g opacity={0.3} style={{ filter: `blur(${40 * layer.unit}px)` }}>
    {PATCHES.map(([x, y, size], index) => (
      <ellipse key={x} cx={layer.width * x} cy={span[0] + (span[1] - span[0]) * y} rx={size * layer.unit} ry={size * 0.6 * layer.unit} fill={tones[index % 2]} />
    ))}
  </g>
);

/** Rows of stone blocks across the layer between `top` and `bottom` (video pixels), `size` units high, joints staggered. */
export const Courses: FC<Readonly<{ layer: LayerProps; span: readonly [number, number]; size: number; color: string }>> = ({ layer, span, size, color }) => {
  const { width, unit } = layer;
  const step = size * unit;
  const rows = Array.from({ length: Math.floor((span[1] - span[0]) / step) }, (_empty, index) => span[1] - (index + 1) * step);
  const joints = (y: number, index: number) => spread(Math.ceil(width / (step * 2.2)) + 1, -width * 0.05 + (index % 2) * step * 1.1, width * 1.05)
    .map((x) => `M ${x} ${y} v ${step}`).join(' ');
  return <path d={rows.map((y, index) => `M ${-width * 0.1} ${y} H ${width * 1.1} ${joints(y, index)}`).join(' ')} stroke={color} strokeWidth={3 * unit} fill="none" />;
};
