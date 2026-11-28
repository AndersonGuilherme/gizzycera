import type { BirdDesign } from './BirdDesign.ts';

/**
 * The bird: a plump little sea-green songbird with a peach breast, a soft three-feather crest swept back, darker wings
 * with pale feather tips, a short amber beak and thin orange legs. A little smaller than the cat. It flies.
 */
export const BIRD: BirdDesign = {
  body: 'M138,522 C136,494 162,476 198,476 C234,476 260,494 262,520 C264,548 240,564 202,564 C166,564 140,550 138,522 Z',
  headPath: 'M244,422 C270,422 288,440 288,463 C288,486 270,503 244,503 C218,503 200,486 200,463 C200,440 218,422 244,422 Z',
  crest: [
    'M226,432 C220,420 214,410 212,400 C211,393 218,391 222,396 C228,404 236,414 242,426 Z',
    'M236,428 C236,414 238,400 242,390 C245,383 251,385 251,392 C252,404 251,416 251,427 Z',
    'M248,428 C252,418 257,410 263,404 C267,400 272,404 270,409 C267,416 262,424 258,431 Z',
  ],
  tail: 'M152,502 C134,498 114,488 98,474 C92,469 84,472 86,480 C88,486 92,490 96,494 C88,494 82,500 86,506 C90,511 98,512 106,512 '
    + 'C98,516 96,524 102,528 C112,532 134,530 154,528 Z',
  wing: 'M10,-8 C-6,-16 -34,-12 -52,2 C-62,10 -70,22 -70,32 C-60,30 -54,28 -48,32 C-42,34 -36,32 -32,28 C-26,32 -18,30 -12,26 '
    + 'C0,22 12,12 16,2 C18,-4 16,-6 10,-8 Z',
  wingMarks: ['M-80,22 C-70,16 -62,20 -56,24 C-50,18 -42,18 -36,22 C-30,16 -22,16 -16,20 C-10,14 -2,14 4,18 L6,40 L-80,40 Z'],
  leg: 'M0,0 L0,28 M0,28 L-9,33 M0,28 L3,35 M0,28 L12,32',
  marks: [
    'M226,494 C248,492 268,502 272,522 L272,572 L190,572 C216,558 232,532 226,494 Z',
    'M70,450 L98,450 L104,540 L70,540 Z',
  ],
  colors: { coat: '#4f9e96', accent: '#f4a47c', eyeColor: '#6b4428', beak: '#f2b33d', legs: '#e08a3a' },
  face: { x: 245, y: 458, scale: 0.46, eyeSpacing: 20, side: 1 },
  joints: { shoulder: { x: 208, y: 496 }, hips: [{ x: 190, y: 556 }, { x: 208, y: 556 }], tailBase: { x: 148, y: 516 }, neck: { x: 236, y: 500 } },
  headBox: { x: 193, y: 357, width: 111, height: 158 },
  travel: 'fly',
};
