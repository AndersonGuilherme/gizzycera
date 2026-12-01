import type { Palette } from '../scenario/BackgroundPalette.ts';
import type { VectorBackground } from '../scenario/BackgroundSource.ts';
import { PAPER } from './Crayon.ts';

const HEX = /^#[0-9a-f]{6}$/i;
// How far a colour moves toward white (lighter wax), how much more saturated it gets, and how much paper it takes in.
const LIFT = 0.1;
const SATURATION = 1.18;
const PAPER_SHARE = 0.08;

type Rgb = readonly [number, number, number];

const channels = (hex: string): Rgb => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as unknown as Rgb;
const toHex = (rgb: Rgb): string => `#${rgb.map((channel) => Math.round(Math.max(0, Math.min(255, channel))).toString(16).padStart(2, '0')).join('')}`;

// Pushes each channel away from the grey of the colour (more saturated), then toward white (lighter).
function brightened(rgb: Rgb): Rgb {
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;
  return rgb.map((channel) => {
    const saturated = grey + (channel - grey) * SATURATION;
    return saturated + (255 - saturated) * LIFT;
  }) as unknown as Rgb;
}

const mixed = (rgb: Rgb, other: Rgb, share: number): Rgb => rgb.map((channel, index) => channel + (other[index]! - channel) * share) as unknown as Rgb;

/** A colour as wax crayon draws it: a little lighter, more saturated and warmed by the paper; a non-#rrggbb value as it is. */
export function crayonColor(hex: string): string {
  if (!HEX.test(hex)) return hex;
  return toHex(mixed(brightened(channels(hex)), channels(PAPER), PAPER_SHARE));
}

// The palettes tuned by hand on the approved art; any other background gets the general rule.
const TUNED: Readonly<Partial<Record<VectorBackground, Palette>>> = {
  village: {
    skyTop: '#8cc3dc', skyMiddle: '#b9dbe4', horizon: '#f6e9c9', sun: '#ffd25e', cloud: '#fffaf0',
    farHills: '#8fbf8a', hill: '#a5cf86', meadow: '#a9d17c', meadowNear: '#8cc068', road: '#efd39a',
    wall: '#fff4e2', wallShade: '#efd9bb', roof: '#ef7a5e', roof2: '#4f9fa0', roofLine: '#c4583f',
    door: '#8a64a8', window: '#6fa7d2', flag: '#f6b93b', mill: '#f6e6c8', millSail: '#d9c29b', wood: '#8a5f3f',
    stone: '#b9b1a6', stoneShade: '#958c80', awning: '#ef7a5e', awning2: '#fffaf0', fruit1: '#f6b93b', fruit2: '#e85d4f',
    trunk: '#8a5a38', leaves: '#7fbf5c', leavesShade: '#5f9f48', bush: '#76b25a', grass: '#5e9a45',
  },
};

/**
 * The colours of a background drawn in crayon: the tuned palette where there is one, the general rule for the rest; a
 * colour the scene overrides (`overrides`) is the scene's, in crayon.
 */
export function crayonPalette<Colors extends Palette>(background: VectorBackground, colors: Colors, overrides: Palette = {}): Colors {
  const tuned = TUNED[background] ?? {};
  const entries = Object.entries(colors).map(([name, hex]) => [name, name in overrides ? crayonColor(hex) : tuned[name] ?? crayonColor(hex)]);
  return Object.fromEntries(entries) as Colors;
}
