import { MEDIEVAL_PALETTES } from './medievalPalettes.ts';

const palace = {
  palaceBrick: '#b67b65',
  palaceShade: '#8b5f52',
  palaceTrim: '#d8b299',
  palaceOpening: '#604942',
} as const;

export const BOLOGNA_PALETTES = {
  'bologna-square': {
    ...MEDIEVAL_PALETTES['bologna-street'],
    ...palace,
    guardCloth: '#788080',
  },
  'workshop-school': {
    ...palace,
    ceiling: '#675447',
    timber: '#886a53',
    wallTop: '#d1c3ae',
    wall: '#e7dac3',
    lime: '#f8ebd1',
    board: '#bba28a',
    shelfShade: '#745e50',
    floorFar: '#b69e83',
    floor: '#947b65',
    seam: '#796455',
    sky: '#bfd3cf',
    light: '#f5daa7',
    brick: '#c08a70',
    clay: '#b8704e',
  },
} as const;
