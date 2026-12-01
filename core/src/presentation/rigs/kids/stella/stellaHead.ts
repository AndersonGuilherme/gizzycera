import type { KidLook } from '../KidDesign.ts';
import { kidFace, type FaceSpec } from '../kidFace.ts';
import { at, group, line, shape, type Art } from '../svgArt.ts';
import { STELLA } from './stellaColors.ts';
import { stellaBackHair, stellaFrontHair } from './stellaHair.ts';

// Stella's 3/4 head from the approved art, in the head's units (placed at -4, -426, 1.04 times taller); her face is
// drawn 24 units right of the head's middle.

const FACE = 'M-85 -38 C-71 -83 -24 -99 26 -99 C88 -100 129 -71 135 -21 C149 12 145 44 125 67 C106 91 70 102 30 102 C-19 103 -57 87 -77 59 C-97 36 -100 -13 -85 -38 Z';
const NOSE = 'M-14 1 C-13 -13 10 -15 15 -2 C21 10 8 19 -2 16 C-10 15 -16 9 -14 1 Z';

/** Stella's face: big round eyes with lashes (near one first), thin brows, the mouth under a small nose. */
export const STELLA_FACE: FaceSpec = {
  eyes: [{ oval: { x: -23, y: -6, rx: 30, ry: 38 }, lashes: -1 }, { oval: { x: 66, y: -18, rx: 24, ry: 38 }, lashes: 1 }],
  brows: [{ x: -23, y: -62, angle: -4, inner: 1 }, { x: 66, y: -74, angle: 4, inner: -1 }],
  brow: { path: 'M-17 2 Q-4 -9 15 -1 Q-3 -4 -17 2 Z', fill: STELLA.deep },
  mouth: { x: 44, y: 66, unit: 1.6, tilt: 0 },
  skin: STELLA.skin,
  cheeks: { ovals: [{ x: -42, y: 39, rx: 15, ry: 13 }, { x: 107, y: 35, rx: 13, ry: 12 }], color: STELLA.cheek },
};

const placedHead = (art: Art): Art => at(-4, -426, group('scale(1 1.04)', art));

/** What of Stella's head is behind her body: the crown and the long curls (they turn with the head). */
export const stellaBehindHead = (look: KidLook): Art => placedHead(stellaBackHair(look));

/** Stella's head in a frame: the face, its features, then the bangs, the temple locks and the flower clip over it. */
export const stellaHead = (look: KidLook): Art =>
  placedHead(shape(FACE, STELLA.skin, 7) + kidFace(STELLA_FACE, look.state, look.id)
    + at(42, 27, shape(NOSE, STELLA.nose, 0) + line('M-13 0 C-11 -12 10 -14 15 -2 C18 5 13 11 8 13')) + stellaFrontHair());
