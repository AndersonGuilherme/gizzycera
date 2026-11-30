import type { FC } from 'react';
import { ChalkBox, ChalkShape, Fill, Glow, Placed } from './parts.tsx';
import { CornerProps, spread } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'arcade'>;

// An arcade ("fliperama") at night, Gizzy style: neon strips along a dark wall, an abstract neon sign over the middle,
// a row of generic cabinets with abstract screens (bars, dots, waves), a patterned carpet and, in both front corners, a
// cabinet seen from the side. No game characters, no maze, no logo or text; chalk lines on the cabinets.

// The neon strips run this many units over the focus; a cabinet every `CABINET_STEP` units, none near the focus.
const STRIP_OVER_FOCUS = 250;
const CABINET_STEP = 270;

// The abstract pictures on the screens, inside a 160 × 130 box centered on (0, 0): bars, slanted stripes, a wave.
const PICTURES: readonly FC<Readonly<{ colors: Colors }>>[] = [
  ({ colors }) => <path d="M -60 -36 h 90 M -60 -6 h 120 M -60 24 h 60" stroke={colors.screenA} strokeWidth={14} strokeLinecap="round" />,
  ({ colors }) => <path d="M -70 30 L -20 -40 M -30 40 L 30 -40 M 10 40 L 70 -40" stroke={colors.screenB} strokeWidth={16} strokeLinecap="round" />,
  ({ colors }) => <path d="M -66 20 Q -44 -40 -22 20 T 22 20 T 66 20" stroke={colors.screenC} strokeWidth={12} fill="none" strokeLinecap="round" />,
];

// A generic upright cabinet standing on (0, 0), 220 units wide: a lit blank top, the screen, the control panel with a
// stick and buttons, and a plain lower door.
const Cabinet: FC<Readonly<{ colors: Colors; index: number; seed: string }>> = ({ colors, index, seed }) => {
  const Picture = PICTURES[index % PICTURES.length]!;
  const body = [colors.cabinetA, colors.cabinetB, colors.cabinetC][index % 3];
  return (
    <g>
      <ChalkShape path="M -110 0 V -520 H 110 V 0 Z" fill={body} chalk={{ seed, width: 4 }} />
      <rect x={-92} y={-504} width={184} height={50} rx={8} fill={colors.neonC} opacity={0.85} />
      <rect x={-92} y={-436} width={184} height={160} rx={10} fill={colors.screen} />
      <g transform="translate(0 -356)"><Picture colors={colors} /></g>
      <path d="M -110 -260 L -126 -200 H 126 L 110 -260 Z" fill={colors.cabinetShade} />
      <path d="M -60 -232 V -258" stroke={colors.stick} strokeWidth={8} />
      <circle cx={-60} cy={-262} r={12} fill={colors.buttonB} />
      {[10, 46, 82].map((x) => <circle key={x} cx={x} cy={-228} r={11} fill={index % 2 ? colors.buttonB : colors.button} />)}
      <rect x={-70} y={-170} width={140} height={130} rx={8} fill={colors.cabinetShade} opacity={0.6} />
    </g>
  );
};

// A neon line across the layer at `y` (video pixels): a soft halo and the bright tube.
const NeonStrip: FC<Readonly<{ layer: LayerProps<Colors>; y: number; color: string }>> = ({ layer, y, color }) => {
  const line = `M ${-layer.width * 0.1} ${y} H ${layer.width * 1.1}`;
  return (
    <>
      <path d={line} stroke={color} strokeWidth={26 * layer.unit} opacity={0.25} />
      <path d={line} stroke={color} strokeWidth={7 * layer.unit} />
    </>
  );
};

// The abstract neon sign on the wall over the middle, centered on (0, 0): a rounded frame around a wave, and dots.
const NeonSign: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <Glow id="arcade-sign" x={0} y={0} radius={240} color={colors.neonA} opacity={0.4} />
    <rect x={-150} y={-95} width={300} height={190} rx={60} stroke={colors.neonA} strokeWidth={14} />
    <path d="M -96 0 Q -72 -50 -48 0 T 0 0 T 48 0 T 96 0" stroke={colors.neonB} strokeWidth={12} />
    {[-200, 200].map((x) => <circle key={x} cx={x} cy={0} r={14} fill={colors.neonC} stroke="none" />)}
  </g>
);

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const { horizon, focus } = backdrop;
  const strip = focus.y - STRIP_OVER_FOCUS * unit;
  const lots = Array.from({ length: Math.ceil(width / (CABINET_STEP * unit)) + 2 }, (_empty, index) => (index - 0.5) * CABINET_STEP * unit);
  const cabinets = lots.filter((x) => Math.abs(x - focus.x) > 260 * unit);
  return (
    <>
      <Fill id="arcade-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <NeonStrip layer={layer} y={strip} color={colors.neonA} />
      <NeonStrip layer={layer} y={strip + 36 * unit} color={colors.neonB} />
      <Placed x={focus.x} y={focus.y} scale={unit}><NeonSign colors={colors} /></Placed>
      {cabinets.map((x, index) => (
        <Placed key={x} x={x} y={horizon} scale={unit}><Cabinet colors={colors} index={index} seed={`arcade-cabinet${index}`} /></Placed>
      ))}
    </>
  );
};

// The carpet: small shapes (dots, triangles, squiggles) in rows that get further apart toward the viewer.
const Carpet: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, height, unit, backdrop } = layer;
  const depth = height * 1.1 - backdrop.horizon;
  const rows = spread(8, 0.05, 1).map((share) => [backdrop.horizon + depth * share * share, 0.5 + share] as const);
  const spots = rows.flatMap(([y, size], row) => spread(12, -0.05, 1.05).map((at, index) => ({ x: width * at + (row % 2) * 50 * unit, y, size: size * unit, kind: (index + row) % 3 })));
  const mark = (kind: number) => ['M -10 0 a 10 10 0 1 0 20 0 a 10 10 0 1 0 -20 0', 'M 0 -12 L 12 8 H -12 Z', 'M -16 0 q 8 -10 16 0 t 16 0'][kind]!;
  const fill = [colors.carpetA, colors.carpetB, colors.carpetC];
  return (
    <g opacity={0.75}>
      {spots.map(({ x, y, size, kind }) => (
        <path key={`${x}${y}`} d={mark(kind)} transform={`translate(${x} ${y}) scale(${size * 1.6})`} fill={kind === 2 ? 'none' : fill[kind]} stroke={kind === 2 ? fill[kind] : 'none'} strokeWidth={4} />
      ))}
    </g>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => (
  <>
    <Fill id="arcade-carpet" layer={layer} stops={[[0, layer.colors.carpetFar], [1, layer.colors.carpet]]} from={layer.backdrop.horizon} />
    <Carpet {...layer} />
  </>
);

// A cabinet seen from the side, its front (screen and control panel) on +x, standing on (0, 0).
const SideCabinet: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <ChalkShape path="M -200 0 V -470 H 60 L 80 -440 V -390 L 40 -300 L 130 -250 V -210 L 90 -200 V 0 Z" fill={colors.cabinetB} chalk={{ seed: 'arcade-side', width: 4 }} />
    <path d="M -170 -120 L -40 -420 M -120 -60 L 10 -360 M -70 0 L 60 -300" stroke={colors.neonA} strokeWidth={16} opacity={0.6} strokeLinecap="round" />
    <path d="M 100 -250 V -290" stroke={colors.stick} strokeWidth={8} />
    <circle cx={100} cy={-296} r={12} fill={colors.buttonB} />
    <ChalkBox x={-200} y={-490} width={270} height={24} corner={6} fill={colors.cabinetShade} chalk={{ seed: 'arcade-side-top', width: 3 }} />
  </g>
);

const Front: FC<LayerProps<Colors>> = (layer) => <CornerProps layer={layer}><SideCabinet colors={layer.colors} /></CornerProps>;

export const arcade: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
