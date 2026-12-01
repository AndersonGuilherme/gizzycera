import { ellipse, group, line, shape, type Art } from '../svgArt.ts';
import { NINI } from './niniColors.ts';

// Nini's 3/4 body from the approved art (`fonte/chars/nini.mjs`, view threeQuarter): art units, feet at 0, 0, before
// her 12% (the rig scales her).

const SHOE = 'M-26 -53 C-15 -58 11 -57 23 -52 C24 -43 34 -40 43 -33 C56 -24 61 -16 58 -6 C45 1 -9 0 -32 -4 C-35 -14 -34 -38 -26 -53Z';
const shoe = (): Art => shape(SHOE, NINI.sneaker) + shape('M36 -38 C49 -32 57 -23 58 -15 C47 -11 27 -13 19 -18 C20 -27 27 -34 36 -38Z', NINI.white, 4)
  + line('M2 -43 Q12 -49 22 -46 M8 -35 Q19 -41 29 -38', 5, NINI.white) + shape('M-33 -15 C-12 -10 36 -8 58 -16 Q62 -10 58 -4 C39 3 -12 2 -32 -2 Q-36 -5 -33 -15Z', NINI.white, 5);

const leg = (x: number, scale: number): Art => group(`translate(${x} -1) scale(${scale})`,
  shape('M-35 -139 Q-8 -151 32 -139 C34 -120 29 -89 27 -65 Q1 -56 -31 -66 C-34 -90 -32 -114 -35 -139Z', NINI.jeans)
  + shape('M-25 -68 Q0 -62 22 -68 L23 -49 Q-2 -45 -25 -51Z', NINI.skin, 5) + shape('M-33 -85 Q0 -78 30 -85 L29 -64 Q0 -56 -32 -63Z', NINI.cuff, 5)
  + line('M-25 -75 Q0 -70 21 -75', 2.5, '#738eb8') + shoe());

const TORSO = 'M-66 -321 Q-39 -341 0 -334 Q44 -341 70 -320 C91 -292 75 -247 69 -226 L-70 -226 C-80 -249 -91 -294 -66 -321Z';
const NECK = 'M-28 -349 Q1 -357 29 -347 L27 -328 Q1 -309 -27 -327Z';
const STRAPS = 'M-59 -325 L-43 -333 Q-25 -300 -24 -273 L-43 -265Z M37 -333 L53 -328 L53 -265 L35 -270Z';
const BIB = 'M-45 -284 Q4 -295 55 -284 Q57 -260 68 -235 L-67 -235 Q-53 -262 -45 -284Z';
const SKIRT = 'M-67 -242 C-38 -254 38 -254 67 -242 C79 -211 98 -165 108 -134 C62 -115 -65 -114 -106 -134 C-96 -176 -78 -220 -67 -242Z';
const HEART = 'M0 19 C-8 13 -27 0 -22 -10 C-18 -19 -6 -16 0 -7 C6 -16 18 -19 22 -10 C27 0 8 13 0 19Z';

const spool = (x: number, angle: number, color: string): Art => group(`translate(${x} -204) rotate(${angle})`,
  shape('M-12 -23 C-7 -29 6 -29 12 -23 L12 16 Q0 25 -12 16Z', color, 4) + line('M-11 -14 L10 -21 M-11 -5 L11 -13 M-11 5 L11 -3 M-10 15 L11 7', 2.5, NINI.white));

const scissors = group('translate(-24 -202) rotate(-13)', line('M-9 -1 L-5 33 Q1 40 4 29 L4 -5 M8 -3 L-2 32 Q0 39 7 35 L18 1', 3.5, '#d7c5c2')
  + ellipse({ x: -7, y: -10, rx: 9, ry: 13 }, '#f4a13a', 4) + ellipse({ x: 15, y: -9, rx: 9, ry: 13 }, '#f4a13a', 4));

/** The apron's heart pocket with the scissors and the thread spools. */
const pocket = group('translate(-15 5)', scissors + spool(7, 26, NINI.pink) + spool(32, 30, NINI.blue)
  + shape('M-51 -188 Q0 -175 53 -189 C52 -169 48 -148 35 -139 C19 -130 -20 -132 -37 -140 Q-51 -150 -51 -188Z', NINI.pocket, 5)
  + group('translate(0 -157) scale(.65)', shape(HEART, NINI.pink, 0)));

/** The jeans and purple sneakers, the cream shirt, the purple apron with its pocket. */
export const niniBody = (): Art =>
  leg(-49, 0.92) + leg(44, 1) + shape(TORSO, NINI.cream) + shape(NECK, NINI.skin, 5) + shape(STRAPS, NINI.apron, 5) + shape(BIB, NINI.apron, 5)
  + shape(SKIRT, NINI.apron) + line('M-59 -230 Q-72 -194 -83 -145 M68 -218 Q79 -184 88 -144', 4, NINI.shade) + pocket;
