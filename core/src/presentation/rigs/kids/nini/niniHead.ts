import type { KidLook } from '../KidDesign.ts';
import { kidFace, type FaceSpec } from '../kidFace.ts';
import { ellipse, group, line, shape, type Art } from '../svgArt.ts';
import { NINI } from './niniColors.ts';
import { niniBackHair, niniHeadband, niniSideRinglets } from './niniHair.ts';

// Nini's 3/4 head from the approved art (head units, placed at 0, -607).

const FACE = 'M-132 153 C-139 100 -83 58 -14 51 C61 44 118 80 130 131 C135 150 126 173 136 192 C152 225 122 253 84 266 C40 281 -33 278 -76 263 C-122 247 -134 207 -132 153Z';
const CHIN = 'M-109 221 C-76 257 -11 269 48 264 C85 261 117 248 130 235 C107 275 13 281 -57 263 C-83 255 -100 239 -109 221Z';
const CROWN = 'M-135 169 C-161 154 -158 124 -143 105 C-150 78 -121 58 -93 59 C-83 40 -44 31 -23 48 C-1 22 40 25 62 43 C80 54 85 69 99 72 C128 70 149 89 148 113 C169 128 162 157 144 165 C133 154 136 141 120 126 C106 112 94 111 77 105 C61 99 53 90 46 86 C51 103 43 118 34 124 C34 102 23 92 8 90 C-18 85 -42 100 -47 124 C-49 144 -76 149 -74 170 C-68 191 -85 222 -107 223 C-126 218 -138 192 -135 169Z';
const CURLS = 'M-138 126 C-150 99 -123 77 -103 85 C-89 90 -92 112 -109 109 M-136 143 C-121 158 -99 140 -101 124 M-120 161 C-139 190 -109 207 -96 190 C-88 180 -100 171 -107 177 M-92 154 C-83 134 -95 117 -74 101 C-64 93 -56 96 -55 104 M-55 87 C-50 68 -28 59 -14 69 C-8 74 -9 81 -15 84 M-12 54 C10 35 38 39 52 57 C62 68 59 78 67 86 M11 60 C31 57 44 68 40 89 M78 82 C92 89 119 79 133 100 C143 114 136 127 127 125 M148 119 C158 131 153 144 145 147';
const SHINE = 'M-135 100 Q-125 85 -113 88 M-125 149 Q-117 152 -109 145 M-111 194 Q-102 198 -97 190 M-77 113 Q-73 107 -67 104 M-43 77 Q-32 68 -24 71 M4 45 Q20 38 34 46 M26 66 Q33 70 35 77 M99 89 Q118 88 128 97 M145 133 Q148 138 145 142';

/** Nini's face: round eyes with lashes (near one first), arched brows, a small mouth. */
export const NINI_FACE: FaceSpec = {
  eyes: [{ oval: { x: -21, y: 165, rx: 36, ry: 42 }, lashes: -1 }, { oval: { x: 66, y: 153, rx: 28, ry: 40 }, lashes: 1 }],
  brows: [{ x: -23, y: 117, angle: 0, inner: 1 }, { x: 66, y: 108, angle: 0, inner: -1 }],
  brow: { path: 'M-17 5 Q-3 -14 17 -5 Q-3 -9 -17 5 Z', fill: NINI.dark },
  mouth: { x: 35, y: 226, unit: 1.5, tilt: 0 },
  skin: NINI.skin,
  cheeks: { ovals: [{ x: -58, y: 218, rx: 19, ry: 12 }, { x: 112, y: 209, rx: 17, ry: 11 }], color: NINI.blush },
};

const nose = group('translate(53 193)', shape('M-15 -2 C-12 -9 5 -14 13 -9 C20 -5 7 12 1 12 C-5 12 -17 4 -15 -2Z', NINI.nose, 5) + line('M-6 -4 Q-1 -7 4 -6', 3, '#e4a37b'));
const ear = ellipse({ x: -91, y: 212, rx: 23, ry: 28 }, NINI.skin, 5) + ellipse({ x: -93, y: 212, rx: 12, ry: 16 }, NINI.skinShade);

/** What of Nini's head is behind her body: the bun and the back ringlets. */
export const niniBehindHead = (look: KidLook): Art => group('translate(0 -607)', niniBackHair(look));

/** Nini's head in a frame: face and features, the curly crown over the forehead, the ear, the headband, the side ringlets. */
export const niniHead = (look: KidLook): Art => group('translate(0 -607)', shape(FACE, NINI.skin) + shape(CHIN, NINI.skinShade, 0)
  + kidFace(NINI_FACE, look.state, look.id) + nose + shape(CROWN, NINI.hair) + line(CURLS, 5, NINI.dark) + line(SHINE, 3.5, NINI.light)
  + ear + niniHeadband(look) + niniSideRinglets(look));
