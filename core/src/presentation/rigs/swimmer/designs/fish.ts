import type { SwimmerDesign } from './SwimmerDesign.ts';

/**
 * The fish: a chubby little lilac fish with a big round head, a mint belly, mint spots on its back and mint tips on its
 * rounded fan tail, and soft scalloped fins. About as tall as the bird is without its crest. It always swims.
 */
export const FISH: SwimmerDesign = {
  body: 'M244,444 C210,432 176,442 154,462 C147,469 142,476 138,482 C142,488 147,495 154,502 C176,522 210,530 244,518 Z',
  headPath: 'M258,440 C280,440 298,458 298,480 C298,502 280,520 258,520 C236,520 218,502 218,480 C218,458 236,440 258,440 Z',
  tail: 'M146,475 C134,464 120,452 104,446 C96,443 91,449 94,457 C97,466 101,474 101,482 C101,490 97,498 94,507 C91,515 96,521 104,518 '
    + 'C120,512 134,500 146,489 Z',
  fins: [
    'M166,466 C168,450 180,436 196,430 C202,428 206,434 204,438 C208,432 216,432 218,438 C220,442 218,446 222,452 Z',
    'M186,510 C186,520 192,530 202,533 C208,535 212,530 209,525 C214,526 217,520 213,515 C210,512 210,510 212,506 Z',
  ],
  fin: 'M5,-5 C-10,-12 -30,-10 -40,1 C-45,8 -43,16 -35,16 C-29,16 -25,14 -21,12 C-15,13 -7,11 0,7 C7,3 9,-3 5,-5 Z',
  finMarks: ['M-50,-20 L-36,-20 C-38,-6 -37,6 -32,20 L-50,20 Z'],
  marks: [
    'M60,494 C140,506 230,512 320,496 L320,560 L60,560 Z',
    'M84,430 L109,430 C103,462 103,502 109,534 L84,534 Z',
    'M184,462 C184,454 196,454 196,462 C196,470 184,470 184,462 Z',
    'M167.5,474 C167.5,468 176.5,468 176.5,474 C176.5,480 167.5,480 167.5,474 Z',
    'M206,454 C206,448.7 214,448.7 214,454 C214,459.3 206,459.3 206,454 Z',
  ],
  colors: { coat: '#8a7bc8', accent: '#a6e2c6', eyeColor: '#5b3a26' },
  face: { x: 260, y: 472, scale: 0.42, eyeSpacing: 19, side: 1 },
  joints: { shoulder: { x: 216, y: 498 }, tailBase: { x: 142, y: 482 }, center: { x: 210, y: 482 } },
  headBox: { x: 212, y: 419, width: 92, height: 114 },
};
