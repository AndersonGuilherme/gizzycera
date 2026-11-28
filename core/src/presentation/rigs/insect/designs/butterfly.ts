import type { InsectDesign } from './InsectDesign.ts';

/**
 * The butterfly: round marigold wings with amber edges and teal spots, a soft violet body with paler bands, a big round
 * head and curled antennae with round tips. Seen from the front, hovering about a person's hip high; about a sixth of
 * a person tall with its antennae.
 */
export const BUTTERFLY: InsectDesign = {
  body: 'M200,458.8 C207,458.8 209.1,467.2 208.4,477 C207.7,488.2 204.2,498 200,502.2 C195.8,498 192.3,488.2 191.6,477 C190.9,467.2 193,458.8 200,458.8 Z',
  headPath: 'M200,429.4 C209.3,429.4 216.8,436.9 216.8,446.2 C216.8,455.5 209.3,463 200,463 C190.7,463 183.2,455.5 183.2,446.2 '
    + 'C183.2,436.9 190.7,429.4 200,429.4 Z',
  stripes: ['M186,479.8 L214,479.8 L214,485.4 L186,485.4 Z', 'M186,489.6 L214,489.6 L214,494.5 L186,494.5 Z'],
  foreWing: 'M0,-2.8 C7,-19.6 22.4,-36.4 40.6,-40.6 C53.2,-43.4 60.2,-33.6 57.4,-22.4 C55.3,-14 50.4,-7 43.4,-4.2 C30.8,1.4 14,2.8 0,2.8 Z',
  hindWing: 'M0,1.4 C15.4,0 33.6,5.6 40.6,16.8 C46.2,26.6 40.6,37.8 30.8,39.2 C21,40.6 11.2,32.2 5.6,21 C2.8,14 0,7 0,1.4 Z',
  foreMarks: {
    spots: [
      'M36.4,-31.5 C40.7,-31.5 44.1,-28.1 44.1,-23.8 C44.1,-19.5 40.7,-16.1 36.4,-16.1 C32.1,-16.1 28.7,-19.5 28.7,-23.8 C28.7,-28.1 32.1,-31.5 36.4,-31.5 Z',
      'M49,-20.3 C50.9,-20.3 52.5,-18.7 52.5,-16.8 C52.5,-14.9 50.9,-13.3 49,-13.3 C47.1,-13.3 45.5,-14.9 45.5,-16.8 C45.5,-18.7 47.1,-20.3 49,-20.3 Z',
    ],
    tips: ['M28,-56 C46.2,-51.8 64.4,-44.8 70,-28 L70,-56 Z'],
  },
  hindMarks: {
    spots: [
      'M26.6,14.7 C30.1,14.7 32.9,17.5 32.9,21 C32.9,24.5 30.1,27.3 26.6,27.3 C23.1,27.3 20.3,24.5 20.3,21 C20.3,17.5 23.1,14.7 26.6,14.7 Z',
    ],
    tips: ['M60,20 C50,30 40,36 26,44 L60,44 Z'],
  },
  antenna: { path: 'M0,0 C0.7,-8.4 4.2,-15.4 11.2,-19.6', tip: { x: 11.2, y: -19.6 }, size: 6 },
  colors: { coat: '#f5b841', accent: '#46b0c2', eyeColor: '#5b3a26', body: '#6b5b9a' },
  face: { x: 201, y: 443, scale: 0.2, eyeSpacing: 8.2, side: 1 },
  joints: { foreRoot: { x: 203, y: 468 }, hindRoot: { x: 203, y: 472 }, antennaBase: { x: 205, y: 432 }, center: { x: 200, y: 470 } },
  headBox: { x: 168, y: 393, width: 65, height: 77 },
  lineScale: 0.55,
};
