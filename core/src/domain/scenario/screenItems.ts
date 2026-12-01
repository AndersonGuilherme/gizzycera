import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextFit, type Fit } from '../layout/TextFit.ts';

/** A text inside an item: the lines `TextFit` chose (the video wraps like the `check`) and the room kept around them. */
export type ItemText = Readonly<{ fit: Fit; font: Font; padding: number }>;
/** One drawn part of a screen, in video pixels; `role` says which part (the views map it to colours); `art`: the library drawing it shows. */
export type ScreenItem = Readonly<{ role: string; rectangle: Rectangle; text?: ItemText; art?: string }>;
/** The items of one part of a screen, placed from the top edge `y` down. */
export type ItemsAt = (y: number) => readonly ScreenItem[];
/** Everything one kind of screen draws, with its origin at the top left of its panel. */
export type ScreenContent = Readonly<{ items: readonly ScreenItem[]; height: number; inset: number }>;

/** What each kind measures by: the panel's width, the padding, the gap between parts and the fonts of each text. */
export type Measures = Readonly<{
  width: number; inset: number; padding: number; gap: number; tile: number; minimum: number;
  small: Font; body: Font; headline: Font;
}>;

export type TextPlace = Readonly<{ x: number; y: number; width: number; font: Font; padding: number }>;

const font = (size: number, maximumLines: number): Font => Font.of({ family: 'text', size, lineHeight: 1.2, maximumLines });

export const HORIZONTAL: Measures = {
  width: 520, inset: 24, padding: 16, gap: 12, tile: 230, minimum: 600, small: font(24, 1), body: font(30, 4), headline: font(38, 5),
};
export const VERTICAL: Measures = {
  width: 760, inset: 30, padding: 22, gap: 16, tile: 330, minimum: 560, small: font(32, 1), body: font(38, 4), headline: font(52, 5),
};

export const bottomOf = (rectangle: Rectangle): number => rectangle.y + rectangle.height;

/** The lowest edge of a list of items. */
export const lowest = (items: readonly ScreenItem[]): number => items.reduce((most, item) => Math.max(most, bottomOf(item.rectangle)), 0);

/** A text item as tall as the lines the text takes, plus its padding. */
export function textItem(role: string, text: string, place: TextPlace): ScreenItem {
  const { x, y, width, font: face, padding } = place;
  const fit = TextFit.measure(text, face, width - 2 * padding);
  const lines = Math.min(fit.lines.length, face.maximumLines());
  const height = Math.ceil(lines * fit.size * face.lineHeight()) + 2 * padding;
  return { role, rectangle: { x, y, width, height }, text: { fit, font: face, padding } };
}

export const shapeItem = (role: string, rectangle: Rectangle): ScreenItem => ({ role, rectangle });

/** The items moved by (`x`, `y`). */
export const moved = (items: readonly ScreenItem[], x: number, y: number): ScreenItem[] =>
  items.map((item) => ({ ...item, rectangle: { ...item.rectangle, x: item.rectangle.x + x, y: item.rectangle.y + y } }));

export const fitsAll = (items: readonly ScreenItem[]): boolean => items.every((item) => item.text === undefined || item.text.fit.fits);
