import { Box, type Rectangle } from '../layout/Box.ts';
import { Boxes } from '../layout/Boxes.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { pagesOf, type InsertDocument } from './Document.ts';
import { LARGE_MEASURE_STEPS, MEASURE_STEPS, type TextItem } from './documentMeasures.ts';
import { pageLayout, type PageDrawing } from './documentPage.ts';
import { columnOfKey } from './documentTable.ts';

/** The document as drawn: its pages, and what does not fit (pt-BR, without the aspect); `boxes()` is what the `check` sees. */
export type DocumentDrawing = Readonly<{ pages: readonly PageDrawing[]; problems: readonly string[]; boxes: () => Boxes }>;

const PAGE_GAP = 28;
// One 16:9 page is a sheet of at most this width in the middle of the room (a document, not a banner).
const WIDEST_PAGE = 1200;

// Two pages side by side in 16:9, one above the other in 9:16; one page alone fills the room (in 16:9, up to a sheet's width).
function sheetsOf(count: number, room: Rectangle, aspect: AspectRatio): Rectangle[] {
  if (aspect.vertical()) {
    const height = (room.height - (count - 1) * PAGE_GAP) / count;
    return Array.from({ length: count }, (_unused, index) => ({ x: room.x, y: room.y + index * (height + PAGE_GAP), width: room.width, height }));
  }
  const width = count === 1 ? Math.min(room.width, WIDEST_PAGE) : (room.width - PAGE_GAP) / 2;
  const left = room.x + (room.width - (count * width + (count - 1) * PAGE_GAP)) / 2;
  return Array.from({ length: count }, (_unused, index) => ({ x: left + index * (width + PAGE_GAP), y: room.y, width, height: room.height }));
}

const fitsAll = (pages: readonly PageDrawing[]): boolean => pages.every((page) => page.fits && page.items.every((item) => item.fit.fits));
// Big type is worth it only whole: at a large step no word may shrink (else the usual steps read as well).
const fitsWhole = (pages: readonly PageDrawing[]): boolean => fitsAll(pages) && pages.every((page) => page.items.every((item) => item.fit.size >= item.font.baseSize()));
const BIG_STEPS = LARGE_MEASURE_STEPS.length - MEASURE_STEPS.length;

const MESSAGES: Readonly<Record<TextItem['role'], (item: TextItem) => string>> = {
  title: (item) => `o título "${item.text}" não cabe`,
  head: (item) => `o nome da coluna ${Number(item.key.split('/')[1]) + 1} "${item.text}" não cabe`,
  cell: (item) => `o texto "${item.text}" não cabe na coluna ${columnOfKey(item.key)}`,
  line: (item) => `a linha "${item.text}" não cabe`,
  note: (item) => `a nota "${item.text}" não cabe na margem`,
};

function problemsOf(pages: readonly PageDrawing[]): string[] {
  const where = (index: number) => (pages.length > 1 ? ` (página ${index + 1})` : '');
  return pages.flatMap((page, index) => [
    ...page.items.filter((item) => !item.fit.fits).map((item) => `${MESSAGES[item.role](item)}${where(index)}`),
    ...(page.fits ? [] : [`a página${pages.length > 1 ? ` ${index + 1}` : ''} não cabe no insert: tire linhas ou notas`]),
  ]);
}

const boxesOf = (pages: readonly PageDrawing[]): Boxes => Boxes.of(pages.map((page, index) => Box.of(`página ${index + 1} do documento`, page.sheet)));

// The room the sheets need, as tall as their words (all pages alike), in the middle of the room it had.
function trimmed(room: Rectangle, pages: readonly PageDrawing[], aspect: AspectRatio): Rectangle {
  const page = Math.max(...pages.map(({ needs }) => needs));
  const height = Math.min(room.height, aspect.vertical() ? pages.length * page + (pages.length - 1) * PAGE_GAP : page);
  return { ...room, y: room.y + (room.height - height) / 2, height };
}

/**
 * A document in the insert's room: its pages placed for the aspect, at the biggest type size where everything fits,
 * on sheets as tall as their words, in the middle of the room.
 */
export function documentLayout(document: InsertDocument, room: Rectangle, aspect: AspectRatio): DocumentDrawing {
  const pages = pagesOf(document);
  const steps = document.large ? LARGE_MEASURE_STEPS : MEASURE_STEPS;
  const layOut = (where: Rectangle, step: number) => pages.map((page, index) => pageLayout(page, sheetsOf(pages.length, where, aspect)[index]!, steps[step]!));
  const attempts = steps.map((_measures, step) => layOut(room, step));
  const found = attempts.findIndex((pagesAt, step) => (document.large && step < BIG_STEPS ? fitsWhole : fitsAll)(pagesAt));
  const step = found === -1 ? attempts.length - 1 : found;
  const chosen = attempts[step]!.every(({ fits }) => fits) ? layOut(trimmed(room, attempts[step]!, aspect), step) : attempts[step]!;
  return { pages: chosen, problems: problemsOf(chosen), boxes: () => boxesOf(chosen) };
}
