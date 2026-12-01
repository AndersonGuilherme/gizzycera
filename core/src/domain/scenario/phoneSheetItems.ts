import { Font } from '../layout/Font.ts';
import { TextFit } from '../layout/TextFit.ts';
import type { PhonePhoto, PhoneSheet } from '../script/StoryScreens.ts';
import { bottomOf, shapeItem, textItem, type ItemsAt, type Measures, type ScreenItem } from './screenItems.ts';

// The heads take up to two lines of the small letters; under them, blank rows (the art never writes in the cells).
const HEAD_LINES = 2;
const LINE_HEIGHT = 1.15;
const BLANK_ROWS = 3;

const headFont = (size: number): Font => Font.of({ family: 'text', size, lineHeight: LINE_HEIGHT, maximumLines: HEAD_LINES });

// One letter size for every head: the smallest any of them needs in its column.
function sharedFont(columns: readonly string[], measures: Measures, room: number): Font {
  const first = headFont(measures.small.baseSize());
  return headFont(Math.min(...columns.map((column) => TextFit.measure(column, first, room).size)));
}

const suffix = (column: number, sheet: PhoneSheet): string => (column === sheet.highlight ? '-high' : '');

function headsOf(sheet: PhoneSheet, measures: Measures, place: Readonly<{ y: number; cell: number }>): ScreenItem[] {
  const pad = measures.padding / 2;
  const font = sharedFont(sheet.columns, measures, place.cell - 2 * pad);
  const heads = sheet.columns.map((column, index) =>
    textItem(`sheet-head${suffix(index, sheet)}`, column, { x: measures.inset + index * place.cell, y: place.y, width: place.cell, font, padding: pad }));
  const height = Math.max(...heads.map((head) => head.rectangle.height));
  return heads.map((head) => ({ ...head, rectangle: { ...head.rectangle, height } }));
}

type Grid = Readonly<{ left: number; top: number; cell: number; row: number }>;

function rowsOf(sheet: PhoneSheet, grid: Grid): ScreenItem[] {
  const rows = Array.from({ length: BLANK_ROWS }, (_row, index) => grid.top + index * grid.row);
  return rows.flatMap((y) => sheet.columns.map((_column, index) =>
    shapeItem(`sheet-cell${suffix(index, sheet)}`, { x: grid.left + index * grid.cell, y, width: grid.cell, height: grid.row })));
}

// The grid keeps this share of the inset from the glass at the sides and under its last row (an empty `sheet-end`),
// so the highlighted column's border is never cut by the glass edge or its round corners.
const MARGIN = 0.5;

/** A spreadsheet: the column heads in one letter size, the highlighted one marked, and blank rows under them. */
export const sheetGrid = (sheet: PhoneSheet, measures: Measures, width: number): ItemsAt => (y) => {
  const margin = measures.inset * MARGIN;
  const inner = { ...measures, inset: measures.inset + margin };
  const cell = (width - 2 * margin) / sheet.columns.length;
  const heads = headsOf(sheet, inner, { y, cell });
  const row = Math.ceil(measures.small.baseSize() * LINE_HEIGHT) + measures.padding;
  const rows = rowsOf(sheet, { left: inner.inset, top: bottomOf(heads[0]!.rectangle), cell, row });
  const end = shapeItem('sheet-end', { x: inner.inset, y: bottomOf(rows.at(-1)!.rectangle), width: width - 2 * margin, height: margin });
  return [...heads, ...rows, end];
};

/** A picture: a library drawing in a frame as big as the video tile, its caption under it. */
export const photoFrame = (photo: PhonePhoto, measures: Measures, width: number): ItemsAt => (y) => {
  const frame: ScreenItem = { ...shapeItem('photo', { x: measures.inset, y, width, height: measures.tile }), art: photo.drawing };
  const caption = photo.caption === undefined ? [] : [textItem('photo-caption', photo.caption, { x: measures.inset, y: bottomOf(frame.rectangle), width, font: measures.body, padding: measures.padding / 2 })];
  return [frame, ...caption];
};
