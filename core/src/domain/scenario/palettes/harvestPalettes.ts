const clayField = {
  sky: '#a8b7b2',
  haze: '#ddd0b3',
  hill: '#8f9675',
  hedge: '#7f8465',
  earthFar: '#b59b7e',
  earth: '#92745e',
  clay: '#80604e',
  cut: '#6c5144',
  furrow: '#b39475',
  stake: '#6e5947',
  straw: '#b2a175',
} as const;

export const HARVEST_PALETTES = {
  'field-plots': clayField,
  'field-pair': clayField,
  'grain-shed': {
    wallTop: '#8f7562',
    wall: '#b79d82',
    seam: '#6e5648',
    beam: '#745643',
    timber: '#947456',
    door: '#786b57',
    daylight: '#e5cba1',
    floorFar: '#b29a7e',
    floor: '#90745c',
    burlap: '#c2a77b',
    sackDark: '#aa875c',
    grain: '#cca86a',
    kernel: '#947345',
  },
} as const;
