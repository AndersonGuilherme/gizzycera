import type { FC } from 'react';
import { ChalkBox, ChalkShape, Fill, Placed } from './parts.tsx';
import { Tree } from './tree.tsx';
import { village } from './village.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'play-bakery'>;

// The kids' play bakery: a little wooden stall out on the village green, under the village sky. Two posts, a striped
// awning with a scalloped edge and a cloth curtain at the back, split in the middle (the way "inside"). The counter is
// a prop in front of the kids (a table that can wobble) and the "PADARIA" sign a prop with a label: none is drawn here.

const line = (seed: string, width = 5) => ({ seed: `bakery-${seed}`, width });
const STRIPES = 8;
const [HALF, TOP, EDGE] = [300, -600, -505];

// The awning: alternating stripes, then the scalloped edge, one scallop per stripe.
const Awning: FC<Readonly<{ colors: Colors }>> = ({ colors }) => {
  const width = (2 * HALF) / STRIPES;
  const stripes = Array.from({ length: STRIPES }, (_unused, index) => -HALF + index * width);
  const scallops = stripes.map((x) => `L ${x} ${EDGE} Q ${x + width / 2} ${EDGE + 46} ${x + width} ${EDGE}`).join(' ');
  return (
    <>
      {stripes.map((x, index) => <path key={x} d={`M ${x} ${TOP} h ${width} V ${EDGE} Q ${x + width / 2} ${EDGE + 46} ${x} ${EDGE} Z`} fill={index % 2 ? colors.awning2 : colors.awning} />)}
      <ChalkShape path={`M ${-HALF - 10} ${TOP} L ${HALF + 10} ${TOP} L ${HALF} ${EDGE} ${scallops.replace(/^L [^ ]+ [^ ]+ /, '')} Z`} chalk={line('awning')} />
    </>
  );
};

// The back curtain in two halves with soft folds, the gap between them where the kids go "inside".
const Curtain: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <>
    <ChalkShape path={`M ${-HALF + 20} ${EDGE} L -18 ${EDGE} Q -30 -260 -12 -20 L ${-HALF + 20} -20 Z`} fill={colors.curtain} chalk={line('curtain-left', 4)} />
    <ChalkShape path={`M 18 ${EDGE} L ${HALF - 20} ${EDGE} L ${HALF - 20} -20 L 12 -20 Q 30 -260 18 ${EDGE} Z`} fill={colors.curtain} chalk={line('curtain-right', 4)} />
    {[-220, -150, -80, 80, 150, 220].map((x) => <path key={x} d={`M ${x} ${EDGE + 20} Q ${x + 12} -260 ${x} -30`} stroke={colors.curtainShade} strokeWidth={10} fill="none" />)}
  </>
);

/** The stall, standing on (0, 0): the curtain, the posts and the awning over them. */
const Stall: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <Curtain colors={colors} />
    <ChalkBox x={-HALF - 14} y={TOP} width={26} height={-TOP} corner={6} fill={colors.wood} chalk={line('post-left')} />
    <ChalkBox x={HALF - 12} y={TOP} width={26} height={-TOP} corner={6} fill={colors.wood} chalk={line('post-right')} />
    <Awning colors={colors} />
  </g>
);

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, ground, unit } = layer;
  const horizon = ground - 150 * unit;
  return (
    <>
      <Fill id="bakery-meadow" layer={layer} stops={[[0, colors.meadow], [1, colors.meadowNear]]} from={horizon} />
      <Placed x={width * 0.9} y={horizon + 20 * unit} scale={unit * 0.9}><Tree trunk={colors.trunk} leaves={colors.leaves} shade={colors.leavesShade} height={520} seed="bakery-tree" sway={layer.sway} /></Placed>
      <Placed x={width * 0.5} y={ground - 30 * unit} scale={unit * 0.95}><Stall colors={colors} /></Placed>
    </>
  );
};

const [Back, , Front] = village.layers;

export const playBakery: VectorBackgroundModel<Colors> = { layers: [Back as FC<LayerProps<Colors>>, Middle, Front as FC<LayerProps<Colors>>] };
