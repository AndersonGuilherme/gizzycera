import type { FC } from 'react';
import type { BOLOGNA_PALETTES } from '../../../../domain/scenario/palettes/bolognaPalettes.ts';
import { Basket, Stall, Well } from './bolognaMarket.tsx';
import { BolognaPalace } from './bolognaPalace.tsx';
import { StreetWall } from './bolognaPortico.tsx';
import { Towers } from './bolognaTowers.tsx';
import { ChalkBox, ChalkShape, Fill, Placed } from './parts.tsx';
import { CornerProps, FloorLines, FloorRows } from './sceneryParts.tsx';
import type { LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = Readonly<Record<keyof (typeof BOLOGNA_PALETTES)['bologna-square'], string>>;

// The main square of Bologna in 1250, Gizzy style: the portico on the left, the invented brick palace at the far end
// with two small guards at its door, the family towers over it, low shops on the right, the well and Ivo's stall by the
// sides, a paved way to the palace door and produce baskets in the front corners. Made-up buildings.

const CLOUDS = [[0.27, 0.2, 1], [0.62, 0.08, 0.75], [0.9, 0.26, 0.85]] as const;
// Pigeons far over the square: x and y as frame and horizon shares, and their size.
const BIRDS = [[0.36, 0.3, 1], [0.4, 0.26, 0.8], [0.74, 0.36, 0.9]] as const;

const Sky: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const skyline = { ...backdrop, horizon: backdrop.horizon - 12 * unit };
  return (
    <>
      <Fill id="square-sky" layer={layer} stops={[[0, colors.skyTop], [1, colors.skyBottom]]} to={backdrop.horizon} />
      {CLOUDS.map(([at, y, size]) => (
        <ellipse key={at} cx={width * at} cy={backdrop.horizon * y + 30 * unit} rx={140 * unit * size} ry={24 * unit * size} fill={colors.cloud} opacity={0.7} />
      ))}
      <path d={BIRDS.map(([at, y, size]) => `M ${width * at - 14 * unit * size} ${backdrop.horizon * y} q ${7 * unit * size} ${-8 * unit * size} ${14 * unit * size} 0 q ${7 * unit * size} ${-8 * unit * size} ${14 * unit * size} 0`).join(' ')} stroke={colors.towerDark} strokeWidth={3 * unit} fill="none" opacity={0.6} />
      <Towers {...layer} backdrop={skyline} />
    </>
  );
};

const Guard: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M -6 0 l 2 -15 8 0 3 15 M 12 0 v -41" fill="none" stroke={colors.palaceOpening} strokeWidth={2.5} />
    <path d="M -6 -28 q 6 -5 12 0 l 4 17 H -9 Z" fill={colors.guardCloth} />
    <circle cy={-33} r={4.5} fill={colors.palaceTrim} />
    <path d="M -6 -34 q 6 -12 12 0 Z" fill={colors.palaceOpening} />
  </g>
);

const FarPalace: FC<LayerProps<Colors>> = ({ width, unit, colors, backdrop }) => (
  <Placed x={width / 2} y={backdrop.horizon} scale={unit * 1.03}>
    <BolognaPalace colors={colors} />
    <g transform="translate(-53 1)"><Guard colors={colors} /></g>
    <g transform="translate(45 1)"><Guard colors={colors} /></g>
  </Placed>
);

const FarShops: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <>
    <ChalkShape path="M -52 0 V -135 H 82 V -171 H 224 V -145 H 365 V 0 Z" fill={colors.rose} chalk={{ seed: 'square-shops', width: 4 }} />
    <path d="M -56 -135 H 82 V -171 H 224 V -145 H 369" fill="none" stroke={colors.roof} strokeWidth={12} />
    <path d="M -52 -62 H 365 V 0 H -52 Z" fill={colors.ochre} />
    <path d="M 2 0 v -27 q 22 -40 44 0 V 0 Z M 103 0 v -27 q 22 -40 44 0 V 0 Z M 205 0 v -27 q 22 -40 44 0 V 0 Z M 307 0 v -27 q 22 -40 44 0 V 0 Z" fill={colors.arcade} />
    <path d="M 6 -111 h 24 v 24 H 6 Z M 136 -135 h 24 v 27 h -24 Z M 271 -117 h 24 v 24 h -24 Z" fill={colors.towerDark} opacity={0.72} />
  </>
);

const SquareFloor: FC<LayerProps<Colors>> = (layer) => {
  const { width, unit, colors, backdrop } = layer;
  const { horizon } = backdrop;
  return (
    <>
      <Fill id="square-paving" layer={layer} stops={[[0, colors.pavingFar], [1, colors.paving]]} from={horizon} />
      <FloorRows layer={layer} color={colors.mortar} count={9} opacity={0.28} />
      <FloorLines layer={layer} color={colors.mortar} count={15} opacity={0.16} />
      <path d={`M ${width / 2 - 40 * unit} ${horizon} H ${width / 2 + 34 * unit} L ${width / 2 + 330 * unit} ${layer.height} H ${width / 2 - 340 * unit} Z`} fill={colors.stone} opacity={0.22} />
      <StreetWall layer={layer} tones={[colors.brick, colors.ochre, colors.rose]} seed="square-portico" />
      <Placed x={width / 2 + 244 * unit} y={horizon} scale={unit}><FarShops colors={colors} /></Placed>
      <FarPalace {...layer} />
    </>
  );
};

// Matching canvas and timber folds the stall into its low counter for the after-market preset.
const Market: FC<LayerProps<Colors>> = ({ width, unit, colors, backdrop }) => (
  <>
    <Placed x={width * 0.13} y={backdrop.horizon + 46 * unit} scale={unit * 0.5}><Well colors={colors} /></Placed>
    <Placed x={width * 0.86} y={backdrop.horizon + 66 * unit} scale={unit * 0.73}>
      {colors.canvas === colors.timber
        ? <ChalkShape path="M -115 0 V -97 H -131 V -122 H 131 V -97 H 115 V 0 H 100 V -97 H -100 V 0 Z" fill={colors.timber} chalk={{ seed: 'square-packed-counter', width: 4 }} />
        : <Stall colors={colors} />}
    </Placed>
  </>
);

const Middle: FC<LayerProps<Colors>> = (layer) => <><SquareFloor {...layer} /><Market {...layer} /></>;

/** Two empty crates and a clay jar left in a corner when the market has packed up; inner side on +x. */
const Crates: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkBox x={-30} y={-120} width={170} height={120} fill={colors.ochre} chalk={{ seed: 'square-crate', width: 5 }} />
    <ChalkBox x={-10} y={-210} width={120} height={90} fill={colors.ochre} chalk={{ seed: 'square-crate-top', width: 4 }} />
    <path d="M -30 -60 H 140 M 25 -120 V 0 M 85 -120 V 0 M -10 -165 H 110 M 50 -210 V -120" stroke={colors.timber} strokeWidth={6} opacity={0.6} />
    <ChalkShape path="M 150 0 Q 140 -70 168 -96 L 160 -114 H 196 L 190 -96 Q 222 -70 214 0 Z" fill={colors.stone} chalk={{ seed: 'square-jar', width: 4 }} />
  </g>
);

// Baskets of produce on a market day; the crates once the stall is packed (canvas the color of the timber).
const Front: FC<LayerProps<Colors>> = (layer) => {
  const { colors } = layer;
  return <CornerProps layer={layer}>{colors.canvas === colors.timber ? <Crates colors={colors} /> : <Basket colors={colors} />}</CornerProps>;
};

export const bolognaSquare: VectorBackgroundModel<Colors> = { layers: [Sky, Middle, Front] };
