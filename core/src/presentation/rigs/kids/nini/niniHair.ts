import { swing, type KidLook } from '../KidDesign.ts';
import { ellipse, group, line, shape, type Art } from '../svgArt.ts';
import { NINI } from './niniColors.ts';

// Nini's hair from the approved art (head units, the head placed at 0, -607): the messy bun and the side ringlets, the
// polka-dot headband with its bow.

const BUN = 'M-75 85 C-106 78 -108 52 -88 37 C-94 12 -64 -8 -38 0 C-20 -14 3 -9 14 7 C35 -9 65 3 69 25 C93 31 94 59 78 72 C89 93 66 111 44 108 C27 126 1 119 -12 111 C-35 122 -66 110 -75 85Z';
const BUN_CURLS = 'M-87 52 C-103 70 -70 95 -48 77 C-31 63 -49 52 -59 60 C-67 66 -58 75 -52 68 M-82 31 C-86 12 -59 0 -44 10 C-25 22 -38 45 -55 41 C-69 37 -60 21 -51 26 M-27 44 C-44 17 -16 -8 3 9 C16 20 7 38 -4 33 M17 38 C13 8 48 1 61 20 C70 35 54 49 41 44 C29 38 35 24 43 28 M58 66 C79 47 89 68 74 82 C63 94 46 94 42 85 M-28 90 C-18 105 7 110 22 93 C29 82 20 71 10 74';
const RINGLET = 'M30 -1 C6 -10 -34 15 -25 43 C-19 57 -1 61 -3 75 C-5 87 -24 89 -23 108 C-22 123 -4 126 -4 141 C-4 151 -13 155 -18 158 C-1 160 10 148 8 136 C6 119 -7 118 -7 107 C-7 96 15 91 17 75 C19 59 6 49 -1 39 C-12 24 0 15 12 10 C20 7 26 4 30 -1Z';

const bun = (x: number): Art => group(`translate(${x} 5) scale(1.12 1.08)`,
  shape(BUN, NINI.hair) + line('M-90 43 C-111 32 -98 7 -75 0 M14 8 C4 -15 35 -21 47 -5 C54 4 49 11 42 11', 5) + line(BUN_CURLS, 5, NINI.dark)
  + line('M-76 24 C-69 13 -57 12 -50 15 M-15 11 C-8 7 -1 13 1 19 M28 22 C35 11 47 12 53 17', 4, NINI.light));

/** A side ringlet hanging from (x, y), bouncing a little; `direction` -1 mirrors it. */
const ringlet = (look: KidLook, [x, y, direction, scale]: readonly [number, number, -1 | 1, number]): Art =>
  group(`translate(${x} ${y}) rotate(${swing(look, { degrees: 4, hertz: 1.6, phase: x / 30 })}) scale(${direction * scale} ${scale})`,
    shape(RINGLET, NINI.hair, 7) + line('M3 12 C-20 18 -23 36 -13 46 C3 63 12 71 1 82 M-7 91 C-27 108 -10 119 -2 129', 4.5, NINI.dark)
    + line('M-17 27 Q-20 36 -14 42 M7 67 Q11 77 5 81', 3.5, NINI.light));

/** Behind her head: the bun and the two long back ringlets. */
export const niniBackHair = (look: KidLook): Art => bun(-80) + ringlet(look, [-127, 90, 1, 1.03]) + ringlet(look, [129, 123, -1, 1.08]);

const WRAP = 'M-146 146 C-138 97 -99 60 -53 47 C3 30 56 53 92 89 C74 82 57 82 45 85 C16 64 -13 60 -47 72 C-85 85 -111 119 -125 161Z';
const SPOTS = [[-133, 139, 5], [-122, 115, 6], [-107, 96, 5], [-86, 80, 6], [-64, 68, 5], [-37, 58, 6], [-10, 54, 5], [17, 56, 6], [43, 64, 5], [64, 75, 4]] as const;
const BOW_SPOTS = [[-59, 56, 5], [-43, 62, 7], [-26, 54, 5], [12, 43, 6], [26, 30, 7], [32, 18, 4]] as const;
const dots = (spots: readonly (readonly [number, number, number])[]): Art => spots.map(([x, y, radius]) => ellipse({ x, y, rx: radius, ry: radius * 0.85 }, NINI.white)).join('');

/** The yellow polka-dot headband, its bow fluttering. */
export const niniHeadband = (look: KidLook): Art =>
  shape(WRAP, NINI.gold, 5) + dots(SPOTS) + group(`translate(-86 66) rotate(${swing(look, { degrees: 6, hertz: 2.1, phase: 0.7 })}) scale(1.19 1.16) translate(0 -66)`,
    shape('M-4 70 C-26 81 -52 75 -73 57 C-49 39 -21 43 -5 61 C-8 36 11 12 42 10 C40 36 24 59 6 69Z', NINI.gold, 6) + dots(BOW_SPOTS)
    + shape('M-14 63 C-11 54 1 51 9 58 C18 65 10 78 0 79 C-8 80 -17 72 -14 63Z', NINI.gold, 5));

/** The two ringlets in front, at the sides of the face. */
export const niniSideRinglets = (look: KidLook): Art => ringlet(look, [-103, 165, 1, 0.91]) + ringlet(look, [146, 133, -1, 1.12]);
