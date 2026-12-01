import { swing, type KidLook } from '../KidDesign.ts';
import { at, ellipse, group, line, shape, type Art } from '../svgArt.ts';
import { STELLA } from './stellaColors.ts';

// Stella's 3/4 body from the approved art (`fonte/chars/stella.mjs`, view threeQuarter): art units, feet at 0, 0.

const SHOE = 'M-38 -49 C-23 -48 -12 -42 2 -50 C15 -56 25 -48 32 -36 C43 -32 58 -23 62 -11 C67 3 59 10 49 12 C12 17 -16 13 -44 5 C-52 2 -51 -8 -48 -19 Z';
const SOLE = 'M-48 -14 C-22 0 38 6 62 -9 C67 3 59 10 49 12 C12 17 -16 13 -44 5 C-52 2 -51 -6 -48 -14 Z';
const TOE = 'M22 -1 C28 -17 41 -25 49 -24 C56 -21 61 -15 62 -9 C55 -5 42 0 22 -1 Z';
const LACES = 'M-7 -32 Q4 -40 17 -36 M2 -22 Q13 -30 26 -27 M12 -13 Q22 -20 34 -18';
const SOCK = 'M-20 -75 Q0 -69 21 -74 L22 -54 Q4 -42 -23 -55 Z';
const LEG = 'M-25 -159 Q-4 -171 24 -160 C24 -132 22 -105 21 -83 L-22 -83 C-24 -107 -29 -133 -25 -159 Z';

const shoe = (): Art => shape(SHOE, STELLA.sneaker) + shape(SOLE, STELLA.cream, 5) + shape(TOE, STELLA.cream, 4) + line(LACES, 6, STELLA.cream);

const leg = (x: number, far: boolean): Art =>
  at(x, 0, shape(LEG, far ? STELLA.warm : STELLA.skin)) + at(x, -17, shape(SOCK, STELLA.cream, 5) + group('scale(.84 1)', shoe()));

const SHORTS = 'M-68 -175 C-37 -184 47 -182 66 -173 C71 -154 77 -131 73 -116 C55 -106 22 -106 4 -114 Q0 -117 -2 -124 C-7 -113 -10 -111 -18 -110 C-40 -105 -64 -109 -77 -117 C-79 -134 -73 -155 -68 -175 Z';
const CUFFS = 'M-76 -132 Q-53 -121 -10 -130 L-3 -123 Q-6 -112 -19 -110 Q-52 -104 -77 -117 Z M4 -128 Q36 -119 74 -134 L74 -116 Q42 -103 4 -114 Z';
const shorts = (): Art => shape(SHORTS, STELLA.denim) + shape(CUFFS, STELLA.denimLight, 0)
  + line('M-76 -132 Q-50 -121 -9 -130 M5 -128 Q38 -121 74 -134 M-2 -124 Q3 -142 3 -163', 4, STELLA.seam)
  + line('M-60 -158 Q-50 -146 -33 -146 M55 -160 Q47 -146 33 -146 M12 -160 Q14 -148 3 -145', 3.6, STELLA.seam);

const SHIRT = 'M-37 -300 C-60 -303 -80 -290 -91 -268 C-98 -256 -104 -240 -108 -225 C-92 -214 -78 -211 -63 -217 C-65 -197 -73 -181 -77 -171 C-49 -153 47 -153 76 -172 C71 -187 67 -204 64 -221 C80 -216 95 -219 109 -233 C100 -254 100 -282 71 -296 C60 -301 45 -302 35 -301 Z';
const STAR = 'M0 -24 Q2 -25 4 -21 L10 -8 L25 -6 Q29 -5 26 -2 L15 9 L18 24 Q18 27 15 26 L0 18 L-14 26 Q-18 28 -18 24 L-15 9 L-26 -2 Q-29 -5 -25 -6 L-10 -8 L-4 -21 Q-2 -25 0 -24 Z';
const shirt = (): Art => group('scale(.94 1)', shape(SHIRT, STELLA.pink)
  + shape('M-105 -228 Q-85 -225 -65 -234 L-64 -217 Q-86 -208 -106 -225 Z M64 -236 Q86 -234 106 -240 L109 -233 Q92 -215 64 -221 Z', STELLA.shade, 0)
  + line('M-61 -249 Q-66 -234 -63 -217 M61 -249 Q61 -231 64 -221 M-104 -233 Q-85 -222 -64 -226 M65 -230 Q86 -226 105 -240', 5)
  + line('M-37 -298 C-24 -269 24 -267 38 -299', 5));

const NECK = at(8, -295, shape('M-31 -32 L31 -34 L35 4 C20 30 -18 28 -35 4 Z', STELLA.skin) + shape('M-29 -11 Q0 8 31 -10 L34 2 Q1 14 -33 2 Z', STELLA.warm, 0));

function bee(): Art {
  const wings = shape('M-32 -13 C-53 -39 -72 -14 -63 5 C-59 16 -48 20 -36 19 M-36 13 C-68 7 -73 36 -53 43 C-46 46 -38 43 -29 38', STELLA.cream, 5)
    + shape('M31 -9 C51 -32 70 -9 60 10 C56 19 47 23 39 24 M39 16 C65 12 69 36 55 44 C46 49 34 43 30 39', STELLA.cream, 5);
  const body = shape('M-48 10 C-47 -17 -26 -32 -2 -32 C27 -33 47 -15 49 10 C54 42 34 58 7 59 C-22 62 -47 50 -50 28 C-51 21 -50 15 -48 10 Z', STELLA.bee)
    + shape('M-49 15 C-25 28 24 31 49 16 L49 26 C25 41 -24 40 -49 27 Z M-40 42 C-15 53 20 56 42 41 C36 53 20 59 5 59 C-16 60 -32 53 -40 42 Z', '#4a2a1e', 0);
  const face = line('M-23 -27 Q-22 -43 -30 -49 M19 -29 Q22 -45 31 -47', 5) + line('M-23 -5 Q-17 -14 -11 -5 M11 -5 Q17 -14 23 -5 M-8 1 Q0 12 8 1', 3.7)
    + ellipse({ x: -28, y: 6, rx: 7, ry: 5 }, '#ee8980') + ellipse({ x: 28, y: 6, rx: 7, ry: 5 }, '#ee8980');
  return wings + body + face;
}

const STRAP = 'M54 -300 C54 -249 -14 -195 -76 -165';

/** The bee bag on her hip, swinging on its strap, and the strap across the shirt. */
const bag = (look: KidLook): Art =>
  line(STRAP, 20) + line(STRAP, 12, STELLA.strap)
  + at(-83, -145, group(`rotate(${-10 + swing(look, { degrees: 6, hertz: 1.3, phase: 1.1 })} 0 -30) scale(.89 .87)`, bee()));

/** The legs, shorts, neck, the pink star shirt, then the bag. */
export const stellaBody = (look: KidLook): Art =>
  leg(-26, true) + leg(42, false) + at(8, 0, shorts()) + NECK + at(8, 0, shirt()) + at(48, -231, group('rotate(9) scale(.88 .93)', shape(STAR, STELLA.star, 0))) + bag(look);
