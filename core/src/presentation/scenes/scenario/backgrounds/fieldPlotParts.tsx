import type { FC } from 'react';
import type { HARVEST_PALETTES } from '../../../../domain/scenario/palettes/harvestPalettes.ts';
import { ChalkShape, Fill, Placed, Ridge } from './parts.tsx';
import { CornerProps } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = Readonly<Record<keyof (typeof HARVEST_PALETTES)['field-plots'], string>>;
type Layer = LayerProps<Colors>;
type BedProps = Readonly<{ x: number; y: number; width: number; depth: number; drift: number; colors: Colors; id: string }>;

/** A far farmhouse on the ridge: a low wall under a hipped roof; standing on (0, 0). */
const Farmhouse: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <>
    <path d="M -90 0 V -60 H 90 V 0 Z" fill={colors.furrow} />
    <path d="M -104 -58 L -60 -104 H 60 L 104 -58 Z" fill={colors.cut} />
    <path d="M -20 0 v -34 h 22 v 34 Z M 40 -40 h 16 v 14 h -16 Z" fill={colors.stake} />
  </>
);

/** A far round tree on the ridge, standing on (0, 0). */
const Tree: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <>
    <path d="M -6 0 V -60 H 6 V 0 Z" fill={colors.stake} />
    <ChalkShape path="M -60 -60 Q -70 -140 0 -150 Q 70 -140 60 -60 Q 0 -40 -60 -60 Z" fill={colors.hedge} chalk={{ seed: 'plots-tree', width: 3, color: colors.hill }} />
  </>
);

/** A bundle of spare stakes and a clod of clay for a front corner; inner side on +x. */
const StakeBundle: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <>
    <ChalkShape path="M 40 0 Q 30 -60 90 -70 Q 160 -66 170 -20 Q 172 0 150 0 Z" fill={colors.clay} chalk={{ seed: 'plots-clod', width: 4, color: colors.cut }} />
    <path d="M -30 0 L 60 -220 M -10 0 L 80 -230 M 10 0 L 96 -214" stroke={colors.stake} strokeWidth={12} strokeLinecap="round" />
    <path d="M 4 -70 L 50 -60" stroke={colors.straw} strokeWidth={8} strokeLinecap="round" />
  </>
);

const Back: FC<Layer> = (layer) => {
  const { width, unit, colors, backdrop: { horizon } } = layer;
  return (
    <>
      <Fill id="plots-sky" layer={layer} stops={[[0, colors.sky], [1, colors.haze]]} to={horizon} />
      <Ridge points={[[-width * 0.1, horizon - 28 * unit], [0, horizon - 70 * unit], [width * 0.24, horizon - 114 * unit], [width * 0.53, horizon - 30 * unit], [width * 0.82, horizon - 93 * unit], [width * 1.1, horizon - 46 * unit]]} base={horizon} fill={colors.hill} />
      <Ridge points={[[-width * 0.1, horizon - 14 * unit], [width * 0.18, horizon - 36 * unit], [width * 0.32, horizon - 41 * unit], [width * 0.52, horizon - 7 * unit], [width * 0.78, horizon - 27 * unit], [width * 1.1, horizon - 14 * unit]]} base={horizon} fill={colors.hedge} />
      <Placed x={width * 0.58} y={horizon - 40 * unit} scale={unit * 0.8}><Farmhouse colors={colors} /></Placed>
      <Placed x={width * 0.2} y={horizon - 70 * unit} scale={unit * 0.7}><Tree colors={colors} /></Placed>
      <Placed x={width * 0.88} y={horizon - 50 * unit} scale={unit * 0.55}><Tree colors={colors} /></Placed>
      <Fill id="plots-earth" layer={layer} stops={[[0, colors.earthFar], [1, colors.earth]]} from={horizon} />
    </>
  );
};

const Stakes: FC<BedProps> = ({ x, y, width, depth, drift, colors }) => (
  <path d={`M ${x - width * 0.34 + drift} ${y} l -2 ${-depth * 0.26} M ${x + width * 0.34 + drift} ${y} l 1 ${-depth * 0.25} M ${x - width / 2} ${y + depth} l -2 ${-depth * 0.36} M ${x + width / 2} ${y + depth} l 1 ${-depth * 0.32}`}
    fill="none" stroke={colors.stake} strokeWidth={depth * 0.052} strokeLinecap="round" />
);

const Bed: FC<BedProps> = (props) => {
  const { x, y, width, depth, drift, colors, id } = props;
  const left = x - width / 2;
  const farLeft = x - width * 0.34 + drift;
  const edge = `M ${farLeft} ${y} H ${farLeft + width * 0.68} L ${left + width} ${y + depth} Q ${x} ${y + depth * 1.12} ${left} ${y + depth} Z`;
  return (
    <g data-bed={id}>
      <path d={edge} transform={`translate(0 ${depth * 0.12})`} fill={colors.cut} />
      <ChalkShape path={edge} fill={colors.clay} chalk={{ seed: `bed-${id}`, width: depth * 0.024, color: colors.furrow }} />
      {[0.24, 0.5, 0.76].map((at) => (
        <path key={at} d={`M ${farLeft + width * 0.68 * at} ${y + depth * 0.15} Q ${left + width * at + drift * 0.53} ${y + depth * 0.49} ${left + width * at} ${y + depth * 0.88}`} fill="none" stroke={colors.furrow} strokeWidth={depth * 0.042} strokeDasharray={`${depth * 0.29} ${depth * 0.07}`} opacity={0.7} />
      ))}
      <Stakes {...props} />
    </g>
  );
};

type RowProps = Readonly<{ layer: Layer; count: number; near: boolean }>;

const BedRow: FC<RowProps> = ({ layer: { width, unit, backdrop: { horizon }, colors }, count, near }) => {
  const span = width * (near ? 0.96 : 0.8);
  const step = span / count;
  return (
    <g>
      {Array.from({ length: count }, (_empty, index) => {
        const x = (width - span) / 2 + step * (index + 0.5);
        const id = `${near ? 'near' : 'far'}-${index}`;
        return <Bed key={id} id={id} x={x} y={horizon + unit * (near ? 74 : 16)} width={step * 0.88} depth={unit * (near ? 66 : 40)} drift={(width / 2 - x) * 0.13} colors={colors} />;
      })}
    </g>
  );
};

const Straws: FC<Layer> = ({ width, height, unit, backdrop: { horizon }, colors }) => (
  <path d={Array.from({ length: 25 }, (_empty, index) => {
    const x = width * ((index * 0.173 + 0.02) % 1);
    const y = horizon + 350 * unit + (height - horizon - 350 * unit) * ((index * 0.61) % 1);
    return `M ${x} ${y} l ${13 * unit} ${-5 * unit} m ${-6 * unit} ${7 * unit} l ${13 * unit} ${-2 * unit}`;
  }).join(' ')} stroke={colors.straw} strokeWidth={2.7 * unit} opacity={0.62} fill="none" />
);

export function fieldModel(columns: 2 | 4): VectorBackgroundModel<Colors> {
  const Beds: FC<Layer> = (layer) => (
    <>
      {columns === 4 && <BedRow layer={layer} count={columns} near={false} />}
      <BedRow layer={layer} count={columns} near />
      <Straws {...layer} />
    </>
  );
  const Front: FC<Layer> = (layer) => <CornerProps layer={layer}><StakeBundle colors={layer.colors} /></CornerProps>;
  return { layers: [Back, Beds, Front] };
}
