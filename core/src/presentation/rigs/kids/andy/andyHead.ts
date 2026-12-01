import type { Expression } from '../../../../domain/cast/PoseAndExpression.ts';
import type { KidLook } from '../KidDesign.ts';
import { kidFaceParts, type FaceSpec } from '../kidFace.ts';
import { group, line, shape, type Art } from '../svgArt.ts';
import { ANDY } from './andyColors.ts';

// Andy's 3/4 head from the approved art (head units; the head is placed at 0, -565, 1.11 times larger).

const HEAD = 'M-107 68C-103 38-75 16-41 14C-26 1-4-11 11-6Q26-2 9 13C31 5 57 9 51 20Q48 25 40 28C76 24 101 53 106 92C111 120 107 142 94 162C85 202 53 222 15 228C-34 231-73 205-86 181L-105 187Q-123 190-111 166Q-135 173-127 153L-116 137Q-143 142-135 125C-126 106-111 96-107 68Z';
const MUZZLE = 'M-112 154C-94 139-68 142-43 149C-16 156 2 134 33 119C60 108 91 94 114 97C136 95 142 118 133 143C126 164 106 177 85 180C74 206 51 225 15 228C-28 228-65 208-82 184Q-92 187-100 186Q-96 181-94 175Q-104 176-109 173Q-106 167-99 163Q-107 161-112 154Z';
const SNOUT = 'M114 97C136 95 142 118 133 143C126 164 106 177 85 180';
const EAR = 'M-38 46C-46 14-29-49-10-70C-2-79 7-72 14-63C34-37 45 5 44 39Z';
const EAR_INSIDE = 'M-26 31C-28 3-14-42-5-54C0-60 7-50 11-42C26-17 29 5 31 27Z';
const NOSE = 'M-32-12C-23-23 16-25 29-15C41-5 29 18 13 28C4 34-3 35-13 27C-28 17-42 0-32-12Z';
const NOSE_SHINE = 'M-19-12C-15-18 4-20 14-16C22-13 12-8 1-7C-9-6-22-7-19-12Z';
const TWITCH = 'M-31-21l-8-7M-20-28l-4-9M34-11q8 2 9 9M33 1q6 2 7 8';

/** Andy's face in the head's units: the near eye first, the far one partly behind the muzzle. */
export const ANDY_FACE: FaceSpec = {
  eyes: [{ oval: { x: -11, y: 102, rx: 40, ry: 52 } }, { oval: { x: 64, y: 89, rx: 32, ry: 48 } }],
  brows: [{ x: -28, y: 34, angle: -25, inner: 1 }, { x: 62, y: 24, angle: 8, inner: -1 }],
  brow: { path: 'M-26 2C-20-9-2-15 15-13C24-12 30-7 28 0C26 7 18 9 10 9C-1 9-10 13-19 15C-28 17-32 10-26 2Z', fill: ANDY.brow },
  mouth: { x: 39, y: 172, unit: 1.9, tilt: 9 },
  skin: ANDY.fur,
  cheeks: { ovals: [{ x: -62, y: 150, rx: 20, ry: 12 }, { x: 98, y: 146, rx: 16, ry: 10 }], color: ANDY.blush },
};

// How far the ears fold down: a sad or worried Andy lets them drop.
const DROOPS: Partial<Record<Expression, number>> = { sad: 24, worried: 12, embarrassed: 10, scared: 18 };

const ear = (x: number, angle: number, scale: number): Art =>
  group(`translate(${x} 0) rotate(${angle} 0 37) scale(${scale})`, shape(EAR, ANDY.fur) + shape(EAR_INSIDE, ANDY.cream, 0));

const nose = (expression: Expression): Art =>
  group('translate(114 108) rotate(-13)', shape(NOSE, ANDY.nose, 5) + shape(NOSE_SHINE, ANDY.noseShine, 0)
    + (expression === 'scrunch' ? line(TWITCH, 4) : ''));

/** Andy's head in a frame: ears (drooping when sad), fur, the far eye, the muzzle, the near eye, brows, mouth, nose. */
export function andyHead(look: KidLook): Art {
  const expression = look.state.expression();
  const droop = DROOPS[expression] ?? 0;
  const face = kidFaceParts(ANDY_FACE, look.state, look.id);
  const art = ear(58, 11 + droop, 1.04) + ear(-70, -2 - droop, 1) + shape(HEAD, ANDY.fur) + face.eyes[1] + shape(MUZZLE, ANDY.cream, 0)
    + line(SNOUT, 8) + face.cheeks + face.eyes[0] + face.brows + face.mouth + nose(expression);
  return group('translate(0 -565) scale(1.11)', art);
}
