import type { CharacterState } from '../../../domain/character/CharacterState.ts';
import { FaceGeometry, type Brow } from '../../../domain/character/FaceGeometry.ts';
import { MouthLayout, type MouthOutline, type MouthParts } from '../../../domain/character/MouthLayout.ts';
import { INK } from '../../../domain/drawing/Crayon.ts';
import { mouthPath } from '../mouthPaths.ts';
import { kidEye, type EyeSpec } from './kidEyes.ts';
import { ellipse, group, line, shape, type Art, type Oval } from './svgArt.ts';

/** A brow of the art: where it sits, its resting angle and which way its inner end points (1: right). */
export type BrowSpec = Readonly<{ x: number; y: number; angle: number; inner: -1 | 1 }>;

/**
 * A kid's face, in the head's own units: the eyes (near one first), the brows (the same order), the brow's drawing, the
 * mouth (its centre, face units to head units, resting tilt), the lid colour (skin or fur) and the cheeks.
 */
export type FaceSpec = Readonly<{
  eyes: readonly EyeSpec[];
  brows: readonly BrowSpec[];
  brow: Readonly<{ path: string; fill: string }>;
  mouth: Readonly<{ x: number; y: number; unit: number; tilt: number }>;
  skin: string;
  cheeks: Readonly<{ ovals: readonly Oval[]; color: string }>;
}>;

const PAINT = { inside: '#782f2a', tongue: '#ef7d6a', teeth: '#fffaf1' };
const CLOSED: ReadonlySet<MouthOutline['kind']> = new Set(['pressed', 'line', 'wave']);
const SIDES = ['left', 'right'] as const;

function brow(spec: BrowSpec, shape0: FaceSpec['brow'], { height, innerAngle }: Brow): Art {
  const turn = spec.angle + innerAngle * spec.inner * 0.8;
  return group(`translate(${spec.x} ${spec.y + height * 0.9}) rotate(${turn})`, shape(shape0.path, shape0.fill, 5));
}

// The open mouth: the dark inside, the tongue and teeth inside its outline, the outline inked.
type Mouthing = Readonly<{ at: (x: number, y: number) => string; unit: number; clip: string }>;

function openMouth(parts: MouthParts, { at, unit, clip }: Mouthing): Art {
  const outline = mouthPath(parts.outline, at, (units) => units * unit);
  const [cx, cy] = at(0, 0).split(',').map(Number);
  const tongue = parts.tongue ? ellipse({ x: cx! + parts.tongue.cx * unit, y: cy! + parts.tongue.cy * unit, rx: parts.tongue.rx * unit, ry: parts.tongue.ry * unit }, PAINT.tongue) : '';
  const teeth = parts.teeth ? `<rect x="${cx! + parts.teeth.x * unit}" y="${cy! + parts.teeth.y * unit}" width="${parts.teeth.width * unit}" height="${parts.teeth.height * unit}" fill="${PAINT.teeth}"/>` : '';
  return `<clipPath id="${clip}"><path d="${outline}"/></clipPath>` + shape(outline, PAINT.inside, 0) + `<g clip-path="url(#${clip})">${teeth}${tongue}</g>` + shape(outline, 'none', 5);
}

/** The mouth the engine lays out for the state (a viseme while speaking, the expression's when silent); `id` names its clip. */
export function kidMouth(spec: FaceSpec['mouth'], state: CharacterState, id: string): Art {
  const parts = MouthLayout.for(state);
  const at = (x: number, y: number) => `${spec.x + x * spec.unit},${spec.y + y * spec.unit}`;
  const drawn = CLOSED.has(parts.outline.kind)
    ? line(mouthPath(parts.outline, at, (units) => units * spec.unit), 6, INK)
    : openMouth(parts, { at, unit: spec.unit, clip: `${id}-mouth` });
  return group(`rotate(${spec.tilt} ${spec.x} ${spec.y})`, drawn);
}

/** The cheeks, rosier when the kid is embarrassed. */
const cheeks = ({ ovals, color }: FaceSpec['cheeks'], state: CharacterState): Art =>
  `<g opacity="${state.expression() === 'embarrassed' ? 0.95 : 0.6}">${ovals.map((oval) => ellipse(oval, color)).join('')}</g>`;

/** A face's pieces, for art that draws something between them (a muzzle over the far eye). */
export type FaceParts = Readonly<{ cheeks: Art; eyes: readonly Art[]; brows: Art; mouth: Art }>;

/** The eyes (gaze, lids, blink), the brows and the mouth of the state, from the engine's face geometry; `id` keeps its clip apart. */
export function kidFaceParts(spec: FaceSpec, state: CharacterState, id: string): FaceParts {
  const face = FaceGeometry.for(state.expression());
  const eyes = FaceGeometry.eyes(state.expression(), state.gaze(), state.eyeClosure());
  const drawnEyes = spec.eyes.map((eye, index) => kidEye(eye, { eyes, lids: eyes[SIDES[index] ?? 'right'] }, spec.skin));
  const brows = spec.brows.map((one, index) => brow(one, spec.brow, face.brows[SIDES[index] ?? 'right'])).join('');
  return { cheeks: cheeks(spec.cheeks, state), eyes: drawnEyes, brows, mouth: kidMouth(spec.mouth, state, id) };
}

/** The whole face in one: cheeks, eyes, brows, mouth. */
export function kidFace(spec: FaceSpec, state: CharacterState, id: string): Art {
  const { cheeks: blush, eyes, brows, mouth } = kidFaceParts(spec, state, id);
  return blush + eyes.join('') + brows + mouth;
}
