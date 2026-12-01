import type { Rectangle } from '../../../../domain/layout/Box.ts';
import { swing, type KidLook } from '../KidDesign.ts';
import { at, ellipse, group, line, shape, type Art } from '../svgArt.ts';
import { STELLA } from './stellaColors.ts';

// Stella's curls from the approved art, in the head's units (the head is placed at -4, -426). The hair is in two
// layers: the crown and the long ringlets behind the body, and in front only the bangs above the brows and two short
// locks at the temples, outside the face: chin and neck stay clear.

/** A piece of hair placed by translate (x, y), rotate and scale (sx, sy). */
type Placement = readonly [x: number, y: number, angle: number, sx: number, sy: number];

const RINGLET = 'M-9 -8 C12 -20 34 -4 29 16 C26 32 1 34 4 48 C7 61 33 61 30 81 C27 102 3 100 5 114 C7 125 25 124 22 138 C20 149 0 151 -9 140 C-24 123 -17 103 0 92 C15 82 12 77 -1 71 C-23 62 -27 41 -12 28 C0 17 16 13 10 5 C6 0 -5 8 -11 4 C-15 1 -14 -5 -9 -8 Z';
const RINGLET_SHINE = 'M-5 -4 C10 -12 24 -1 22 11 C19 27 -8 32 -7 47 C-7 63 22 66 21 80 C21 94 -5 100 -6 113 C-8 125 1 133 11 135';
const RINGLET_DEPTH = 'M12 18 C5 23 -10 29 -12 37 M12 86 C4 92 -9 95 -13 107';
const RINGLET_BOX: Rectangle = { x: -27, y: -20, width: 61, height: 171 };
const CLUMP = 'M-32 29 C-52 12 -47 -17 -25 -32 C-5 -47 24 -40 37 -22 C49 -6 44 17 29 30 C12 43 -15 44 -32 29 Z';
const CLUMP_BOX: Rectangle = { x: -52, y: -47, width: 101, height: 91 };

const placed = ([x, y, angle, sx, sy]: Placement, art: Art): Art => group(`translate(${x} ${y}) rotate(${angle}) scale(${sx} ${sy})`, art);

const ringlet = (placement: Placement): Art =>
  placed(placement, shape(RINGLET, STELLA.hair, 7) + line(RINGLET_DEPTH, 4) + line(RINGLET_SHINE, 6, STELLA.copper));

const clump = (placement: Placement): Art => placed(placement, shape(CLUMP, STELLA.hair, 7)
  + line('M-33 14 C-40 -2 -28 -25 -7 -29 C12 -33 31 -21 31 -4', 7, STELLA.copper)
  + line('M-19 26 C-34 17 -29 -6 -14 -14 C-2 -21 15 -15 18 -3 C22 9 8 19 0 11 C-6 5 -3 -2 3 -3', 5));

// Behind: the crown, the left locks (moved 8 left) and the right ones (moved 10 right), each bouncing a little.
const CROWN_CLUMPS: readonly Placement[] = [[-141, -83, -45, 0.8, 0.8], [-110, -123, -35, 0.96, 0.96], [-65, -147, -22, 0.95, 0.95], [-16, -158, 12, 1.08, 1.08], [43, -149, 29, 0.91, 0.91], [91, -126, 42, 0.86, 0.86], [126, -91, 53, 0.72, 0.72]];
const LEFT_LOCKS: readonly Placement[] = [[-134, -90, 31, 1.06, 1.02], [-155, -51, 21, 0.91, 1.1], [-163, -10, 15, 0.8, 0.87], [-127, -101, 13, 1, 1.49]];
const RIGHT_LOCKS: readonly Placement[] = [[134, -83, -29, -0.9, 1.07], [150, -53, -19, -0.78, 1.02], [123, -50, -13, -0.82, 1.2]];
const CROWN = 'M-153 -37 C-141 -90 -102 -127 -53 -141 C-11 -160 59 -154 101 -130 C138 -109 155 -73 154 -36 C166 -9 159 43 142 64 C133 88 117 96 98 91 C65 61 -58 61 -88 96 C-112 111 -148 101 -154 74 C-177 52 -175 2 -153 -37 Z';
const LOOPS = 'M-145 -69 C-180 -68 -185 -92 -168 -105 C-158 -113 -143 -106 -140 -94 M-96 -144 C-126 -155 -127 -180 -110 -188 C-96 -195 -82 -184 -83 -173 M118 -108 C143 -133 164 -115 163 -98 C162 -84 151 -78 139 -81 M142 -60 C176 -67 184 -42 168 -32 C162 -28 154 -31 152 -36';

// A lock swinging from its top, its phase fixed by where it hangs.
const bouncing = (look: KidLook, placement: Placement): Art => {
  const [x, y, angle, sx, sy] = placement;
  return ringlet([x, y, angle + swing(look, { degrees: 5, hertz: 1.7, phase: x / 40 }), sx, sy]);
};

/** The crown and the long ringlets, behind the body (they turn with the head). */
export const stellaBackHair = (look: KidLook): Art =>
  line(LOOPS, 6, STELLA.deep) + shape(CROWN, STELLA.deep, 7) + CROWN_CLUMPS.map(clump).join('')
  + LEFT_LOCKS.map((lock) => bouncing(look, lock)).join('') + RIGHT_LOCKS.map((lock) => bouncing(look, lock)).join('');

// In front: three bangs clumps and the fringe above the brows, two short temple locks kept outside the face.
const BANG_CLUMPS: readonly Placement[] = [[-52, -105, -31, 0.85, 0.85], [51, -119, 32, 0.82, 0.82], [100, -101, 53, 0.74, 0.74]];
const TEMPLE_LOCKS: readonly Placement[] = [[-123, -81, 8, 1, 0.9], [-113, -84, 9, 0.7, 0.62]];
const FRINGE = 'M-61 -107 C-66 -133 -43 -154 -21 -154 C1 -155 20 -139 19 -120 C18 -107 8 -101 0 -104 C-8 -107 -6 -118 -12 -118 C-21 -118 -19 -99 -30 -92 C-41 -85 -58 -94 -61 -107 Z';

function flowerClip(): Art {
  const petal = shape('M0 -6 C-9 -7 -13 -14 -12 -22 C-11 -37 11 -37 12 -22 C13 -14 8 -7 0 -6 Z', STELLA.clip, 3.2);
  const petals = [0, 1, 2, 3, 4].map((index) => group(`rotate(${72 * index - 12})`, petal)).join('');
  return at(-111, -108, group('rotate(-14) scale(1.08)', petals + ellipse({ x: 0, y: 0, rx: 9, ry: 9 }, STELLA.clipMiddle, 3) + ellipse({ x: -2, y: -2, rx: 3, ry: 3 }, STELLA.star)));
}

/** The hair drawn over the face: bangs high on the forehead, temple locks outside the cheeks, and the flower clip. */
export const stellaFrontHair = (): Art =>
  BANG_CLUMPS.map(clump).join('') + at(12, 0, shape(FRINGE, STELLA.hair, 7) + line('M-51 -109 C-56 -125 -40 -143 -22 -144 C-7 -144 5 -136 8 -125', 7, STELLA.copper))
  + TEMPLE_LOCKS.map(ringlet).join('') + flowerClip();

// The axis-aligned box of a base box turned and scaled by a placement.
function placedBox(box: Rectangle, [x, y, angle, sx, sy]: Placement): Rectangle {
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const corners = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]]
    .map(([cx, cy]) => [x + cx! * sx * cos - cy! * sy * sin, y + cx! * sx * sin + cy! * sy * cos] as const);
  const [xs, ys] = [corners.map(([cx]) => cx), corners.map(([, cy]) => cy)];
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

/** Where each piece of the front hair reaches (head units), for the rule that it never covers the face nor the neck. */
export const stellaFrontHairBoxes = (): readonly Rectangle[] =>
  [...BANG_CLUMPS.map((clumpAt) => placedBox(CLUMP_BOX, clumpAt)), ...TEMPLE_LOCKS.map((lock) => placedBox(RINGLET_BOX, lock))];

/** What the hair must leave clear (head units): the face from under the brows to the chin, and the neck. */
export const STELLA_CLEAR: readonly Rectangle[] = [{ x: -85, y: -45, width: 230, height: 147 }, { x: -10, y: 95, width: 70, height: 60 }];
