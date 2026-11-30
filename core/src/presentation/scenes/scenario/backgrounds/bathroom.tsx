import type { FC } from 'react';
import { ChalkBox, ChalkShape, Fill, Glow, Placed } from './parts.tsx';
import { Faucet, PottedPlant, Tiles } from './routineParts.tsx';
import { CornerProp, FloorLines, FloorRows } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'bathroom'>;

// A home bathroom in the morning, Gizzy style: tiled walls, a mirror over the sink behind the characters, a towel bar
// on the left, a striped shower curtain on the right, a tiled floor and, in front, a bath mat with a plant and a
// laundry basket; chalk lines on the fixtures.

// The mirror, in units around the backdrop's focus.
const MIRROR = { wide: 220, high: 220 } as const;
// The mirror hangs this far above the focus, clear of the tap in 16:9.
const MIRROR_LIFT = 20;

const Mirror: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <rect x={-MIRROR.wide / 2 - 14} y={-MIRROR.high / 2 - 14} width={MIRROR.wide + 28} height={MIRROR.high + 28} rx={40} fill={colors.frame} />
    <ChalkBox x={-MIRROR.wide / 2} y={-MIRROR.high / 2} width={MIRROR.wide} height={MIRROR.high} corner={30} fill={colors.mirror} chalk={{ seed: 'bath-mirror', width: 5 }} />
    <path d="M -70 -40 L -20 -90 M -74 0 L 10 -84 M 40 70 L 74 36" stroke={colors.mirrorShine} strokeWidth={10} strokeLinecap="round" opacity={0.8} />
    <ChalkBox x={-80} y={-MIRROR.high / 2 - 60} width={160} height={22} corner={11} fill={colors.light} chalk={{ seed: 'bath-light', width: 3 }} />
  </g>
);

// The sink on its pedestal, standing on (0, 0), with the tap and a cup.
const Sink: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkShape path="M -30 0 L -22 -94 H 22 L 30 0 Z" fill={colors.sink} chalk={{ seed: 'bath-pedestal', width: 4 }} />
    <ChalkShape path="M -120 -150 H 120 V -136 Q 110 -84 0 -84 Q -110 -84 -120 -136 Z" fill={colors.sink} chalk={{ seed: 'bath-basin', width: 5 }} />
    <Placed x={-6} y={-150} scale={0.7}><Faucet color={colors.steel} seed="bath-faucet" /></Placed>
    <ChalkBox x={70} y={-196} width={34} height={46} corner={6} fill={colors.cup} chalk={{ seed: 'bath-cup', width: 3 }} />
  </g>
);

// A towel bar with a striped towel hanging from it, the bar on (0, 0).
const TowelBar: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkShape path="M -80 0 H 80 L 70 200 H -70 Z" fill={colors.towel} chalk={{ seed: 'bath-towel', width: 4 }} />
    <path d="M -76 150 H 76 M -74 170 H 74" stroke={colors.towelStripe} strokeWidth={8} />
    <path d="M -120 0 H 120" stroke={colors.steel} strokeWidth={12} strokeLinecap="round" />
    <path d="M -116 -14 V 0 M 116 -14 V 0" stroke={colors.steel} strokeWidth={10} strokeLinecap="round" />
  </g>
);

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const { horizon, focus } = backdrop;
  // The towel bar sits halfway between the frame's left side and the mirror.
  const side = (focus.x - (MIRROR.wide / 2) * unit) / 2;
  return (
    <>
      <Fill id="bath-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <Tiles layer={layer} top={focus.y - 200 * unit} bottom={horizon} size={60} tile={colors.tile} grout={colors.grout} />
      <Glow id="bath-light-glow" x={focus.x} y={focus.y - 180 * unit} radius={320 * unit} color={colors.light} opacity={0.35} />
      <Placed x={focus.x} y={focus.y - MIRROR_LIFT * unit} scale={unit}><Mirror colors={colors} /></Placed>
      <Placed x={focus.x} y={horizon} scale={unit}><Sink colors={colors} /></Placed>
      <Placed x={Math.max(side, width * 0.1)} y={focus.y - 40 * unit} scale={unit}><TowelBar colors={colors} /></Placed>
    </>
  );
};

// The shower curtain hanging from its rod, standing on (0, 0) with the folds toward -x.
const Curtain: FC<Readonly<{ colors: Colors }>> = ({ colors }) => {
  const folds = [-150, -90, -30, 30, 90, 150, 210];
  return (
    <g>
      <ChalkShape path="M -180 -600 H 260 V -10 Q 230 6 200 -10 Q 170 6 140 -10 Q 110 6 80 -10 Q 50 6 20 -10 Q -10 6 -40 -10 Q -70 6 -100 -10 Q -130 6 -180 -10 Z" fill={colors.curtain} chalk={{ seed: 'bath-curtain', width: 5 }} />
      <path d={folds.map((x) => `M ${x} -596 V -14`).join(' ')} stroke={colors.curtainShade} strokeWidth={14} opacity={0.7} />
      <path d="M -200 -606 H 280" stroke={colors.steel} strokeWidth={12} strokeLinecap="round" />
      {[-170, -110, -50, 10, 70, 130, 190, 250].map((x) => <circle key={x} cx={x} cy={-600} r={8} fill="none" stroke={colors.steel} strokeWidth={4} />)}
    </g>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  return (
    <>
      <Fill id="bath-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={backdrop.horizon} />
      <FloorRows layer={layer} color={colors.seam} count={8} opacity={0.5} />
      <FloorLines layer={layer} color={colors.seam} count={13} opacity={0.5} />
      <Placed x={width * 0.92} y={backdrop.horizon + 30 * unit} scale={unit}><Curtain colors={colors} /></Placed>
    </>
  );
};

// The bath mat on the floor with a plant beside it; drawn in prop units, its inner side on +x.
const MatAndPlant: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkShape path="M -200 -60 Q -200 -90 -170 -90 H 170 Q 200 -90 196 -60 L 186 -10 Q 182 10 150 10 H -200 Z" fill={colors.mat} chalk={{ seed: 'bath-mat', width: 4 }} />
    <path d="M -200 -64 H 186 M -200 -36 H 190" stroke={colors.matStripe} strokeWidth={8} opacity={0.8} />
    <Placed x={30} y={-80} scale={0.8}>
      <PottedPlant leaves={colors.leaves} leavesDark={colors.leavesDark} pot={colors.pot} seed="bath-pot" />
    </Placed>
  </g>
);

// A woven laundry basket, cut by the frame; its inner side on +x.
const Basket: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkShape path="M -200 -250 H 140 L 116 0 H -200 Z" fill={colors.basket} chalk={{ seed: 'bath-basket', width: 5 }} />
    <path d="M -200 -190 H 134 M -200 -130 H 128 M -200 -70 H 122" stroke={colors.basketShade} strokeWidth={10} />
    <ChalkBox x={-210} y={-272} width={364} height={30} corner={12} fill={colors.basketShade} chalk={{ seed: 'bath-basket-rim', width: 4 }} />
  </g>
);

const Front: FC<LayerProps<Colors>> = ({ colors, backdrop }) => (
  <>
    <CornerProp corner={backdrop.corners.left}><MatAndPlant colors={colors} /></CornerProp>
    <CornerProp corner={backdrop.corners.right} right><Basket colors={colors} /></CornerProp>
  </>
);

export const bathroom: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
