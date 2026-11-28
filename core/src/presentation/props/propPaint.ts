import type { Paint } from './PropArt.ts';

export type Palette = Readonly<Record<string, string>>;

/** The item's slot colours with a script's overrides on top. */
export function paletteOf(defaults: Palette, overrides: Palette = {}): Palette {
  return { ...defaults, ...overrides };
}

/** The SVG colour of a paint: a slot's colour from the palette, a fixed colour, or "none". */
export function colorOf(paint: Paint, palette: Palette): string {
  if (paint === 'none') return 'none';
  if ('color' in paint) return paint.color;
  return Object.hasOwn(palette, paint.slot) ? palette[paint.slot] : 'none';
}
