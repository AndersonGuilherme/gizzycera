import type { Rectangle } from '../layout/Box.ts';
import { Font } from '../layout/Font.ts';
import { TextFit, type Fit } from '../layout/TextFit.ts';
import type { Hand } from './Document.ts';

/** The type sizes of a page and its spacing, in px; a smaller step scales them all. */
export type PageMeasures = Readonly<{ title: Font; head: Font; cell: Font; line: Font; note: Font; padding: number; gap: number; cellPad: number; noteShare: number }>;

/** What a page draws of text: where, which words at which size, in which hand, and whether it fits. */
export type TextItem = Readonly<{
  key: string; role: 'title' | 'head' | 'cell' | 'line' | 'note'; text: string; area: Rectangle; fit: Fit; font: Font;
  hand?: Hand; struck?: true; added?: true;
}>;

const font = (size: number, maximumLines: number): Font => Font.of({ family: 'text', size, lineHeight: 1.2, maximumLines });

// The 16:9 and 9:16 pages are about as wide (two 16:9 pages side by side, one 9:16 page across): one set of sizes.
const BASE: PageMeasures = {
  title: font(44, 1), head: font(30, 1), cell: font(32, 2), line: font(34, 1), note: font(30, 3), padding: 30, gap: 16, cellPad: 8, noteShare: 0.24,
};

const scaled = (each: Font, share: number): Font => font(Math.round(each.baseSize() * share), each.maximumLines());

const measuresAt = (share: number): PageMeasures => ({
  ...BASE,
  title: scaled(BASE.title, share), head: scaled(BASE.head, share), cell: scaled(BASE.cell, share), line: scaled(BASE.line, share), note: scaled(BASE.note, share),
  padding: Math.round(BASE.padding * share), gap: Math.round(BASE.gap * share), cellPad: Math.round(BASE.cellPad * share),
});

/** The measures to try, biggest first: as designed, then 85% and 72% (a full page in a small room). */
export const MEASURE_STEPS: readonly PageMeasures[] = [1, 0.85, 0.72].map(measuresAt);
/** A large document's: big type first (1.8×, 1.5×, 1.25×), then the usual steps. */
export const LARGE_MEASURE_STEPS: readonly PageMeasures[] = [1.8, 1.5, 1.25].map(measuresAt).concat(MEASURE_STEPS);

// Below this size a document's words no longer read on a phone: a text that only fits smaller does not fit.
const SMALLEST_TYPE = 21;

/** A text measured in its area (one font's lines tall); it fits only at a readable size. */
export function textItem(item: Omit<TextItem, 'area' | 'fit'>, area: Omit<Rectangle, 'height'>): TextItem {
  const fit = TextFit.measure(item.text, item.font, area.width);
  return { ...item, area: { ...area, height: item.font.maximumHeight() }, fit: { ...fit, fits: fit.fits && fit.size >= SMALLEST_TYPE } };
}
