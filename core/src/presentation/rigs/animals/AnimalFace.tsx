import type { FC, ReactNode } from 'react';
import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { FaceGeometry, type Brow, type EyesState, type Lids } from '../../../domain/character/FaceGeometry.ts';
import { MouthLayout, type MouthParts, type Oval, type Rect } from '../../../domain/character/MouthLayout.ts';
import { mouthPath } from '../mouthPaths.ts';
import { shade, useSvgId } from '../svg.ts';
import type { FaceSpot } from './animalLook.ts';

/** `eye` is the iris, `line` the brows and the mouth outline, `inside` the open mouth, `fur` the lids (the head's colour). */
export type FaceColors = Readonly<{ eye: string; line: string; inside: string; fur: string }>;
/** `mouth` draws the viseme mouth its own way (a bird's beak); the default is the open mouth with lips. */
type FaceProps = Readonly<{ state: CharacterState; spot: FaceSpot; colors: FaceColors; mouth?: (parts: MouthParts) => ReactNode }>;

// Face units (head radius 100). Rounder eyes than a person's; the mouth draws a little larger than the face unit, as
// Gizzy's does, so the visemes read on a small head.
const EYE = { width: 44, height: 50, corner: 20, iris: 16, pupil: 8, travel: { x: 8, y: 8 } } as const;
const BROW = { above: 9, size: 0.5 } as const;
const MOUTH = { drop: 56, scale: 1.5, closed: 3.4, open: 2.4 } as const;
const PAINT = { tongue: '#e2707d', teeth: '#ffffff', white: '#fbf8f1', pupil: '#17110e' } as const;
const BROW_SHAPE = 'M-30,8 C-22,-6 12,-11 30,-1 C16,-3 -16,-1 -30,8 Z';
const SIDES = [-1, 1] as const;
// The eye lines are drawing units wide (2.8 and 2.4). On a face this size or larger they keep that width; a smaller face
// (an insect's) thins them in proportion, so its tiny eyes do not fill up with outline.
const FULL_LINES = 0.42;
const lineWidth = (spot: FaceSpot, width: number) => width * Math.min(1, spot.scale / FULL_LINES);

type EyeProps = Readonly<{ spot: FaceSpot; eyes: EyesState; side: -1 | 1; colors: FaceColors }>;

const EyeShape: FC<Readonly<{ spot: FaceSpot; side: -1 | 1; fill: string; stroke?: string }>> = ({ spot, side, fill, stroke }) => {
  const [width, height] = [EYE.width * spot.scale, EYE.height * spot.scale];
  const x = spot.x + side * spot.eyeSpacing - width / 2;
  return <rect x={x} y={spot.y - height / 2} width={width} height={height} rx={EYE.corner * spot.scale} fill={fill} stroke={stroke} strokeWidth={stroke ? lineWidth(spot, 2.8) : 0} />;
};

// The iris follows the gaze (toward the side the face looks), with a slightly tall pupil and a highlight.
const Iris: FC<EyeProps> = ({ spot, eyes, side, colors }) => {
  const { pupil } = eyes;
  const x = spot.x + side * spot.eyeSpacing + spot.side * pupil.x * EYE.travel.x * spot.scale;
  const y = spot.y + (2 + pupil.y * EYE.travel.y) * spot.scale;
  const [iris, size] = [EYE.iris * spot.scale, EYE.pupil * spot.scale * pupil.scale];
  return (
    <g>
      <circle cx={x} cy={y} r={iris} fill={colors.eye} stroke={shade(colors.eye, -0.35)} strokeWidth={lineWidth(spot, 2.4)} />
      <ellipse cx={x} cy={y} rx={size * 0.82} ry={size * 1.12} fill={PAINT.pupil} />
      <circle cx={x + iris * pupil.catchlight.x} cy={y + iris * pupil.catchlight.y} r={iris * pupil.catchlight.radius} fill="#ffffff" />
    </g>
  );
};

const LidPair: FC<Readonly<{ spot: FaceSpot; side: -1 | 1; lids: Lids; fur: string }>> = ({ spot, side, lids, fur }) => {
  const [cx, half] = [spot.x + side * spot.eyeSpacing, (EYE.height / 2) * spot.scale];
  const halfWidth = (EYE.width / 2) * spot.scale * 1.7;
  return (
    <g fill={fur}>
      <ellipse cx={cx} cy={spot.y - 2 * half * (1 - lids.upper) - 1} rx={halfWidth} ry={half + 1} transform={`rotate(${-side * lids.tilt} ${cx} ${spot.y})`} />
      <ellipse cx={cx} cy={spot.y + 2 * half * (1 - lids.lower) + 1} rx={halfWidth} ry={half} />
    </g>
  );
};

const Eye: FC<EyeProps> = (props) => {
  const clip = useSvgId('animal-eye');
  const { spot, side, eyes, colors } = props;
  return (
    <g>
      <clipPath id={clip}><EyeShape spot={spot} side={side} fill="#000000" /></clipPath>
      <EyeShape spot={spot} side={side} fill={PAINT.white} />
      <g clipPath={`url(#${clip})`}>
        <Iris {...props} />
        <LidPair spot={spot} side={side} lids={side < 0 ? eyes.left : eyes.right} fur={colors.fur} />
      </g>
      <EyeShape spot={spot} side={side} fill="none" stroke={colors.line} />
    </g>
  );
};

const OneBrow: FC<Readonly<{ spot: FaceSpot; brow: Brow; side: -1 | 1; color: string }>> = ({ spot, brow, side, color }) => {
  const x = spot.x + side * (spot.eyeSpacing + 2 * spot.scale);
  const y = spot.y - (EYE.height / 2 + BROW.above - brow.height) * spot.scale;
  const size = BROW.size * spot.scale;
  return <path d={BROW_SHAPE} fill={color} transform={`translate(${x} ${y}) rotate(${-side * brow.innerAngle}) scale(${-side * size} ${size})`} />;
};

/** Face units → drawing units around the mouth line, below the eyes. */
function mouthUnits(spot: FaceSpot) {
  const px = (units: number) => units * spot.scale * MOUTH.scale;
  const [x, y] = [spot.x, spot.y + MOUTH.drop * spot.scale];
  return { px, at: (dx: number, dy: number) => `${x + px(dx)},${y + px(dy)}`, x, y };
}

const CLOSED: ReadonlySet<string> = new Set(['pressed', 'line', 'wave']);

const Mouth: FC<Readonly<{ parts: MouthParts; spot: FaceSpot; colors: FaceColors }>> = ({ parts, spot, colors }) => {
  const clip = useSvgId('animal-mouth');
  const { px, at, x, y } = mouthUnits(spot);
  const path = mouthPath(parts.outline, at, px);
  if (CLOSED.has(parts.outline.kind)) return <path d={path} fill="none" stroke={colors.line} strokeWidth={px(MOUTH.closed)} strokeLinecap="round" />;
  const band = (rect: Rect, fill: string) => <rect x={x + px(rect.x)} y={y + px(rect.y)} width={px(rect.width)} height={px(rect.height)} fill={fill} />;
  const tongue = (oval: Oval) => <ellipse cx={x + px(oval.cx)} cy={y + px(oval.cy)} rx={px(oval.rx)} ry={px(oval.ry)} fill={PAINT.tongue} />;
  return (
    <g>
      <clipPath id={clip}><path d={path} /></clipPath>
      <path d={path} fill={colors.inside} />
      <g clipPath={`url(#${clip})`}>{parts.teeth && band(parts.teeth, PAINT.teeth)}{parts.tongue && tongue(parts.tongue)}</g>
      <path d={path} fill="none" stroke={colors.line} strokeWidth={px(MOUTH.open)} strokeLinejoin="round" />
    </g>
  );
};

const Sweat: FC<Readonly<{ spot: FaceSpot }>> = ({ spot }) => (
  <path d="M0,-18 C6,-6 11,1 11,8 A11,11 0 0,1 -11,8 C-11,1 -6,-6 0,-18 Z" fill="#a9dcff" stroke="#ffffff" strokeWidth={3}
    transform={`translate(${spot.x + spot.side * 80 * spot.scale} ${spot.y - 40 * spot.scale}) rotate(${spot.side * 18}) scale(${spot.scale})`} />
);

/**
 * An animal's face from the same domain geometry as the people's: the eyes, brows and mouth of the state's expression,
 * the gaze and the blink, and the viseme mouth while it speaks (so an animal lip-syncs like anyone in the cast).
 */
export const AnimalFace: FC<FaceProps> = ({ state, spot, colors, mouth }) => {
  const face = FaceGeometry.for(state.expression());
  const eyes = FaceGeometry.eyes(state.expression(), state.gaze(), state.eyeClosure());
  return (
    <g>
      {SIDES.map((side) => <Eye key={side} spot={spot} eyes={eyes} side={side} colors={colors} />)}
      {SIDES.map((side) => <OneBrow key={side} spot={spot} brow={side < 0 ? face.brows.left : face.brows.right} side={side} color={colors.line} />)}
      {mouth ? mouth(MouthLayout.for(state)) : <Mouth parts={MouthLayout.for(state)} spot={spot} colors={colors} />}
      {face.sweat && <Sweat spot={spot} />}
    </g>
  );
};
