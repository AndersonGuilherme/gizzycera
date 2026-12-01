import type { Rectangle } from '../layout/Box.ts';
import type { DocumentNote, DocumentPage } from './Document.ts';
import { textItem, type PageMeasures, type TextItem } from './documentMeasures.ts';
import { tableLayout, type Rule } from './documentTable.ts';

/** A margin arrow, from the note toward the page. */
export type Arrow = Readonly<{ from: Readonly<{ x: number; y: number }>; to: Readonly<{ x: number; y: number }> }>;
/**
 * A page as drawn: its sheet, its texts, its table rules, its blank cells, its margin arrows, whether all of it fits the
 * sheet and how tall the sheet needs to be for it (`needs`, its padding included).
 */
export type PageDrawing = Readonly<{ sheet: Rectangle; items: readonly TextItem[]; rules: readonly Rule[]; blanks: readonly Rectangle[]; arrows: readonly Arrow[]; fits: boolean; needs: number }>;

type Flow = Readonly<{ items: readonly TextItem[]; bottom: number }>;

const ADDED_INDENT = 44;
// An arrow keeps this far from the note's first letter (its slant included) and from the body.
const ARROW_GAP = 16;
// The room between a margin note and the page's body, where its arrow runs.
const ARROW_ROOM = 80;
const bottomOf = (rectangle: Rectangle): number => rectangle.y + rectangle.height;

// The body: the sheet inside its padding, less a margin column on each side that has notes.
function bodyOf(page: DocumentPage, inner: Rectangle, measures: PageMeasures): Rectangle {
  const sides = new Set((page.notes ?? []).map(({ side }) => side));
  const margin = inner.width * measures.noteShare + ARROW_ROOM;
  const left = sides.has('left') ? margin : 0;
  return { x: inner.x + left, y: inner.y, width: inner.width - left - (sides.has('right') ? margin : 0), height: inner.height };
}

function titleOf(page: DocumentPage, body: Rectangle, measures: PageMeasures): Flow {
  if (page.title === undefined) return { items: [], bottom: body.y };
  const item = textItem({ key: 'title', role: 'title', text: page.title, font: measures.title }, { x: body.x, y: body.y, width: body.width });
  return { items: [item], bottom: bottomOf(item.area) + measures.gap };
}

// The written lines under the table, one under the other; an added one is tucked in, indented.
function linesOf(page: DocumentPage, body: Rectangle, measures: PageMeasures): Flow {
  const step = measures.line.maximumHeight() + measures.gap / 2;
  const items = (page.lines ?? []).map((line, index) => {
    const indent = line.added ? ADDED_INDENT : 0;
    const where = { x: body.x + indent, y: body.y + index * step, width: body.width - indent };
    return textItem({ key: `line/${index}`, role: 'line', text: line.text, font: measures.line, ...(line.hand ? { hand: line.hand } : {}), ...(line.struck ? { struck: true } : {}), ...(line.added ? { added: true } : {}) }, where);
  });
  return { items, bottom: body.y + items.length * step };
}

function noteItem(note: DocumentNote, index: number, place: Readonly<{ x: number; y: number; width: number; measures: PageMeasures }>): TextItem {
  return textItem({ key: `note/${index}`, role: 'note', text: note.text, font: place.measures.note, ...(note.hand ? { hand: note.hand } : {}) }, place);
}

// The notes of each side stacked in their margin from `top`; an arrow points from each one that has it toward the body.
function notesOf(page: DocumentPage, frame: Readonly<{ inner: Rectangle; body: Rectangle; top: number }>, measures: PageMeasures): Flow & Readonly<{ arrows: readonly Arrow[] }> {
  const { inner, body, top } = frame;
  const width = inner.width * measures.noteShare;
  const step = measures.note.maximumHeight() + measures.gap;
  const placed = (page.notes ?? []).map((note, index) => {
    const order = (page.notes ?? []).slice(0, index).filter(({ side }) => side === note.side).length;
    const x = note.side === 'left' ? inner.x : inner.x + inner.width - width;
    return { note, item: noteItem(note, index, { x, y: top + order * step, width, measures }) };
  });
  const arrows = placed.filter(({ note }) => note.arrow).map(({ note, item }) => arrowOf(note, item, body));
  return { items: placed.map(({ item }) => item), bottom: Math.max(top, ...placed.map(({ item }) => bottomOf(item.area))), arrows };
}

// Out of the note's first line, across the room between the margin and the body, toward the body.
function arrowOf(note: DocumentNote, item: TextItem, body: Rectangle): Arrow {
  const { area } = item;
  const y = area.y + (item.fit.size * item.font.lineHeight()) / 2;
  if (note.side === 'left') return { from: { x: area.x + area.width + ARROW_GAP, y }, to: { x: body.x - ARROW_GAP, y } };
  return { from: { x: area.x - ARROW_GAP, y }, to: { x: body.x + body.width + ARROW_GAP, y } };
}

/** A page on its sheet: the title, the table, the written lines and the margin notes, top to bottom; `fits` when it all stays on the sheet. */
export function pageLayout(page: DocumentPage, sheet: Rectangle, measures: PageMeasures): PageDrawing {
  const inner = { x: sheet.x + measures.padding, y: sheet.y + measures.padding, width: sheet.width - 2 * measures.padding, height: sheet.height - 2 * measures.padding };
  const body = bodyOf(page, inner, measures);
  const title = titleOf(page, body, measures);
  const table = tableLayout(page, { ...body, y: title.bottom }, measures);
  const lines = linesOf(page, { ...body, y: title.bottom + table.height + (table.height > 0 ? measures.gap : 0) }, measures);
  const notes = notesOf(page, { inner, body, top: title.bottom }, measures);
  const bottom = Math.max(lines.bottom, notes.bottom);
  const [fits, needs] = [bottom <= bottomOf(inner) + 0.5, bottom + measures.padding - sheet.y];
  return { sheet, items: [...title.items, ...table.items, ...lines.items, ...notes.items], rules: table.rules, blanks: table.blanks, arrows: notes.arrows, fits, needs };
}
