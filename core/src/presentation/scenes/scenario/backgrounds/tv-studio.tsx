import type { FC } from 'react';
import { ChalkBox, ChalkDisc, ChalkShape, Fill, Glow, Placed } from './parts.tsx';
import { CornerProp, spread } from './sceneryParts.tsx';
import type { ColorsOf, LayerProps, VectorBackgroundModel } from './VectorBackgroundModel.ts';

type Colors = ColorsOf<'tv-studio'>;

// A TV studio during a live show, Gizzy style: a truss of spotlights over a backdrop of abstract shapes (circles, a
// half ring, stripes), a glossy floor with a round stage riser where the characters stand and, in the front corner, a
// studio camera on its pedestal. No logo, no text, no known show's set; chalk lines on the riser and the camera.

// The backdrop panel rises this many units over the focus; the truss hangs this far over the panel.
const PANEL_OVER_FOCUS = 200;
const TRUSS_OVER_PANEL = 50;

// The abstract shapes of the backdrop around the focus, drawn in units: a two-tone disc, a big disc, a half ring, a
// rounded bar, stripes and dots.
const Shapes: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <circle cx={-260} cy={60} r={170} fill={colors.shapeC} opacity={0.85} />
    <path d="M 160 120 A 190 190 0 0 1 540 120 H 470 A 120 120 0 0 0 230 120 Z" fill={colors.shapeB} opacity={0.9} />
    <rect x={-520} y={-150} width={260} height={56} rx={28} fill={colors.shapeA} />
    <path d="M 300 -180 l 120 -60 M 340 -140 l 120 -60 M 380 -100 l 120 -60" stroke={colors.shapeD} strokeWidth={22} strokeLinecap="round" />
    {spread(5, -120, 120).map((x) => <circle key={x} cx={x} cy={170} r={12} fill={colors.shapeD} />)}
    <ChalkDisc x={0} y={0} radius={130} fill={colors.shapeA} chalk={{ seed: 'studio-disc', width: 5 }} />
    <path d="M -126 20 H 126 A 126 126 0 0 1 -126 20 Z" fill={colors.shapeB} />
  </g>
);

// A spotlight hanging from the truss on (0, 0), tilted by `tilt` degrees, with its beam toward the stage.
const Spotlight: FC<Readonly<{ colors: Colors; tilt: number; reach: number }>> = ({ colors, tilt, reach }) => (
  <g transform={`rotate(${tilt})`}>
    <path d={`M -34 60 L ${-reach * 0.32} ${reach} H ${reach * 0.32} L 34 60 Z`} fill={colors.lamp} opacity={0.12} />
    <path d="M 0 0 V 18" stroke={colors.truss} strokeWidth={8} />
    <path d="M -34 18 H 34 L 26 64 H -26 Z" fill={colors.lampBody} />
    <ellipse cx={0} cy={62} rx={26} ry={7} fill={colors.lamp} />
  </g>
);

// The truss across the layer at `y` (video pixels): two bars with a zigzag between them.
const Truss: FC<Readonly<{ layer: LayerProps<Colors>; y: number }>> = ({ layer, y }) => {
  const { colors, width, unit } = layer;
  const step = 40 * unit;
  const zigzag = Array.from({ length: Math.ceil((width * 1.2) / step) }, (_empty, index) => `L ${-width * 0.1 + (index + 1) * step} ${y + (index % 2 ? 0 : 30 * unit)}`);
  return (
    <g stroke={colors.truss} fill="none">
      <path d={`M ${-width * 0.1} ${y} H ${width * 1.1} M ${-width * 0.1} ${y + 30 * unit} H ${width * 1.1}`} strokeWidth={8 * unit} />
      <path d={`M ${-width * 0.1} ${y} ${zigzag.join(' ')}`} strokeWidth={4 * unit} />
    </g>
  );
};

const Back: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  const { horizon, focus } = backdrop;
  const [panel, wide] = [focus.y - PANEL_OVER_FOCUS * unit, Math.min(1300 * unit, width * 0.94)];
  const truss = panel - TRUSS_OVER_PANEL * unit;
  return (
    <>
      <Fill id="studio-wall" layer={layer} stops={[[0, colors.wallTop], [1, colors.wall]]} to={horizon} />
      <rect x={focus.x - wide / 2} y={panel} width={wide} height={horizon - panel} rx={30 * unit} fill={colors.panel} />
      <g clipPath="url(#studio-panel)">
        <clipPath id="studio-panel"><rect x={focus.x - wide / 2} y={panel} width={wide} height={horizon - panel} rx={30 * unit} /></clipPath>
        <Placed x={focus.x} y={focus.y} scale={unit}><Shapes colors={colors} /></Placed>
      </g>
      <Truss layer={layer} y={truss} />
      {spread(5, 0.1, 0.9).map((at, index) => (
        <Placed key={at} x={width * at} y={truss + 30 * unit} scale={unit}><Spotlight colors={colors} tilt={(2 - index) * 9} reach={(horizon - truss) / unit} /></Placed>
      ))}
    </>
  );
};

// The round stage riser: its top from the horizon to just under the feet, and its lit front edge.
const Riser: FC<LayerProps<Colors>> = ({ colors, width, unit, ground, backdrop }) => {
  const [top, edge] = [backdrop.horizon + 20 * unit, ground + 50 * unit];
  const [inset, high] = [Math.min(width * 0.1, 200 * unit), 50 * unit];
  const surface = `M ${inset} ${top} H ${width - inset} Q ${width} ${top} ${width + 40 * unit} ${edge} H ${-40 * unit} Q 0 ${top} ${inset} ${top} Z`;
  return (
    <>
      <ChalkShape path={surface} fill={colors.riserTop} chalk={{ seed: 'studio-riser', width: 4 * unit }} />
      <rect x={-width * 0.1} y={edge} width={width * 1.2} height={high} fill={colors.riser} />
      {spread(16, 0, 1).map((at) => <circle key={at} cx={width * at} cy={edge + high / 2} r={6 * unit} fill={colors.riserLight} />)}
    </>
  );
};

const Middle: FC<LayerProps<Colors>> = (layer) => {
  const { colors, width, unit, backdrop } = layer;
  return (
    <>
      <Fill id="studio-floor" layer={layer} stops={[[0, colors.floorFar], [1, colors.floor]]} from={backdrop.horizon} />
      <Glow id="studio-shine" x={width / 2} y={backdrop.horizon + 40 * unit} radius={width * 0.4} color={colors.shine} opacity={0.6} />
      <Riser {...layer} />
    </>
  );
};

// The studio camera on its pedestal, facing +x: wheels, the column, the body, the lens and the viewfinder hood.
const Camera: FC<Readonly<{ colors: Colors }>> = ({ colors }) => (
  <g>
    <path d="M -80 0 L 30 -40 L 140 0" stroke={colors.cameraShade} strokeWidth={16} strokeLinecap="round" fill="none" />
    {[-80, 140].map((x) => <circle key={x} cx={x} cy={-6} r={16} fill={colors.cameraShade} />)}
    <ChalkBox x={14} y={-300} width={32} height={262} fill={colors.camera} chalk={{ seed: 'studio-column', width: 3 }} />
    <path d="M 30 -300 L -90 -240" stroke={colors.cameraShade} strokeWidth={12} strokeLinecap="round" />
    <ChalkBox x={-90} y={-420} width={190} height={120} corner={14} fill={colors.camera} chalk={{ seed: 'studio-camera', width: 4 }} />
    <ChalkShape path="M 100 -400 H 170 L 190 -410 V -310 L 170 -320 H 100 Z" fill={colors.cameraShade} chalk={{ seed: 'studio-lens', width: 4 }} />
    <ellipse cx={186} cy={-360} rx={10} ry={42} fill={colors.lens} />
    <rect x={-80} y={-466} width={100} height={46} rx={8} fill={colors.cameraShade} />
  </g>
);

const Front: FC<LayerProps<Colors>> = ({ colors, backdrop }) => (
  <CornerProp corner={backdrop.corners.right} right><Camera colors={colors} /></CornerProp>
);

export const tvStudio: VectorBackgroundModel<Colors> = { layers: [Back, Middle, Front] };
