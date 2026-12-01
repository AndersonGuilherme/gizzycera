import type { EyesState, Lids } from '../../../domain/character/FaceGeometry.ts';
import { SQUEEZED } from '../../../domain/character/FaceGeometry.ts';
import { at, ellipse, line, shape, type Art, type Oval } from './svgArt.ts';

/** One eye of the art: its oval (head units) and, for an eye with lashes, the side they sweep to (1: right, -1: left). */
export type EyeSpec = Readonly<{ oval: Oval; lashes?: -1 | 1 }>;

const WHITE = '#fffaf1';
const PUPIL = '#211917';
const SHUT = 0.97;

// Where a horizontal chord at `y` meets the eye's ellipse (centred on 0, 0).
const chordX = (eye: Oval, y: number): number => eye.rx * Math.sqrt(Math.max(0, 1 - (y / eye.ry) ** 2));

// The lid over the top of the eye down to `upper` of its height, its edge inked.
function upperLid(eye: Oval, upper: number, skin: string): Art {
  if (upper <= 0.02) return '';
  const y = -eye.ry + 2 * eye.ry * Math.min(upper, 1);
  const x = chordX(eye, y);
  return shape(`M${-x} ${y} A${eye.rx} ${eye.ry} 0 ${y > 0 ? 1 : 0} 1 ${x} ${y} Z`, skin, 0) + line(`M${-x} ${y} Q0 ${y + eye.ry * 0.12} ${x} ${y}`, 5);
}

// The cheek pushing up from below to `lower` of the height (a happy crescent).
function lowerLid(eye: Oval, lower: number, skin: string): Art {
  if (lower <= 0.02) return '';
  const y = eye.ry - 2 * eye.ry * Math.min(lower, 0.9);
  const x = chordX(eye, y);
  return shape(`M${x} ${y} A${eye.rx} ${eye.ry} 0 ${y < 0 ? 1 : 0} 1 ${-x} ${y} Z`, skin, 0) + line(`M${-x} ${y} Q0 ${y - eye.ry * 0.12} ${x} ${y}`, 4);
}

// The pupil where the gaze puts it, with its catchlight.
function pupil(eye: Oval, eyes: EyesState): Art {
  const { x, y, scale, catchlight } = eyes.pupil;
  const centre = { x: x * eye.rx * 0.4, y: y * eye.ry * 0.34 + eye.ry * 0.05 };
  const [rx, ry] = [eye.rx * 0.38 * scale, eye.ry * 0.42 * scale];
  const light = { x: centre.x + catchlight.x * rx, y: centre.y + catchlight.y * ry, rx: rx * catchlight.radius * 1.3, ry: rx * catchlight.radius * 1.3 };
  return ellipse({ ...centre, rx, ry }, PUPIL) + ellipse(light, WHITE);
}

const lashes = (eye: Oval, side: -1 | 1): Art =>
  at(side * eye.rx * 0.62, -eye.ry * 0.78, line(`M0 0 L${side * 9} -9 M${side * 6} 6 L${side * 16} 0 M${side * 9} 14 L${side * 20} 10`, 4));

// Shut tight (laughing, a scrunch): an arc, no white.
const squeezed = (eye: Oval): Art => line(`M${-eye.rx * 0.85} ${eye.ry * 0.1} Q0 ${-eye.ry * 0.75} ${eye.rx * 0.85} ${eye.ry * 0.1}`, 6);

// Closed (a blink): the lid over the whole eye and a soft line.
const closed = (eye: Oval, skin: string): Art =>
  ellipse({ x: 0, y: 0, rx: eye.rx, ry: eye.ry }, skin) + line(`M${-eye.rx * 0.85} ${eye.ry * 0.05} Q0 ${eye.ry * 0.45} ${eye.rx * 0.85} ${eye.ry * 0.05}`, 5);

/** One eye in a state: the white, the pupil following the gaze, the lids (with the blink) and the lashes. */
export function kidEye(spec: EyeSpec, { eyes, lids }: Readonly<{ eyes: EyesState; lids: Lids }>, skin: string): Art {
  const eye = { ...spec.oval, x: 0, y: 0 };
  const extra = spec.lashes === undefined ? '' : lashes(eye, spec.lashes);
  if ((eyes.squeeze ?? 0) >= SQUEEZED) return at(spec.oval.x, spec.oval.y, squeezed(eye));
  if (lids.upper >= SHUT) return at(spec.oval.x, spec.oval.y, closed(eye, skin) + extra);
  const open = ellipse(eye, WHITE, 5) + pupil(eye, eyes) + upperLid(eye, lids.upper, skin) + lowerLid(eye, lids.lower, skin);
  return at(spec.oval.x, spec.oval.y, extra + open + ellipse(eye, 'none', 5));
}
