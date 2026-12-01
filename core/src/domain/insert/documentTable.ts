import type { Rectangle } from '../layout/Box.ts';
import type { DocumentCell, DocumentPage } from './Document.ts';
import { textItem, type PageMeasures, type TextItem } from './documentMeasures.ts';

/** A rule of the table, from one point to another. */
export type Rule = Readonly<{ x1: number; y1: number; x2: number; y2: number }>;
/** The table as drawn: its texts, its rules, the cells left blank on purpose, and its height. */
export type TableDrawing = Readonly<{ items: readonly TextItem[]; rules: readonly Rule[]; blanks: readonly Rectangle[]; height: number }>;

type Columns = Readonly<{ xs: readonly number[]; widths: readonly number[] }>;

const SHORTEST = 8;
const NONE: TableDrawing = { items: [], rules: [], blanks: [], height: 0 };

// How many columns: the heads, or the widest row when there are none.
const countOf = (page: DocumentPage): number => Math.max(page.columns?.length ?? 0, ...(page.rows ?? []).map(({ cells }) => cells.length));

// Each column as wide as its longest text needs (never under eight letters), sharing the body's width.
function columnsOf(page: DocumentPage, count: number, body: Rectangle): Columns {
  const longest = Array.from({ length: count }, (_unused, index) => Math.max(SHORTEST, page.columns?.[index]?.length ?? 0, ...(page.rows ?? []).map(({ cells }) => cells[index]?.text?.length ?? 0)));
  const total = longest.reduce((sum, each) => sum + each, 0);
  const widths = longest.map((each) => (body.width * each) / total);
  const xs = widths.map((_width, index) => body.x + widths.slice(0, index).reduce((sum, each) => sum + each, 0));
  return { xs, widths };
}

function headsOf(page: DocumentPage, columns: Columns, where: Readonly<{ y: number; measures: PageMeasures }>): TextItem[] {
  const { cellPad, head } = where.measures;
  return (page.columns ?? []).map((text, index) =>
    textItem({ key: `head/${index}`, role: 'head', text, font: head }, { x: columns.xs[index]! + cellPad, y: where.y + cellPad, width: columns.widths[index]! - 2 * cellPad }));
}

function cellItem(cell: DocumentCell, place: Readonly<{ key: string; area: Omit<Rectangle, 'height'> }>, measures: PageMeasures): TextItem[] {
  if (cell.blank || cell.text === undefined) return [];
  return [textItem({ key: place.key, role: 'cell', text: cell.text, font: measures.cell, ...(cell.hand ? { hand: cell.hand } : {}), ...(cell.struck ? { struck: true } : {}) }, place.area)];
}

type RowPlace = Readonly<{ row: number; y: number; height: number }>;

function rowOf(page: DocumentPage, columns: Columns, place: RowPlace & Readonly<{ measures: PageMeasures }>): Pick<TableDrawing, 'items' | 'blanks'> {
  const cells = page.rows?.[place.row]?.cells ?? [];
  const pad = place.measures.cellPad;
  const areas = cells.map((_cell, index) => ({ x: columns.xs[index]! + pad, y: place.y + pad, width: columns.widths[index]! - 2 * pad }));
  const items = cells.flatMap((cell, index) => cellItem(cell, { key: `cell/${place.row}/${index}`, area: areas[index]! }, place.measures));
  const blanks = cells.flatMap((cell, index) => (cell.blank ? [{ ...areas[index]!, height: place.height - 2 * pad }] : []));
  return { items, blanks };
}

// The rules: under the heads and each row, and between the columns, from the top of the table to its bottom.
function rulesOf(columns: Columns, rows: readonly number[], body: Rectangle): Rule[] {
  const across = rows.map((y) => ({ x1: body.x, y1: y, x2: body.x + body.width, y2: y }));
  const bottom = rows.at(-1) ?? body.y;
  const down = columns.xs.slice(1).map((x) => ({ x1: x, y1: body.y, x2: x, y2: bottom }));
  return [...across, ...down];
}

/** The table at the top of `body`: the column heads, then each row (two lines of letters tall), with its rules. */
export function tableLayout(page: DocumentPage, body: Rectangle, measures: PageMeasures): TableDrawing {
  const count = countOf(page);
  if (count === 0) return NONE;
  const columns = columnsOf(page, count, body);
  const headHeight = page.columns ? measures.head.maximumHeight() + 2 * measures.cellPad : 0;
  const rowHeight = measures.cell.maximumHeight() + 2 * measures.cellPad;
  const rows = (page.rows ?? []).map((_row, row) => rowOf(page, columns, { row, y: body.y + headHeight + row * rowHeight, height: rowHeight, measures }));
  const ends = [...(page.columns ? [body.y + headHeight] : []), ...rows.map((_row, row) => body.y + headHeight + (row + 1) * rowHeight)];
  const items = [...headsOf(page, columns, { y: body.y, measures }), ...rows.flatMap((row) => row.items)];
  return { items, rules: rulesOf(columns, ends, body), blanks: rows.flatMap((row) => row.blanks), height: (ends.at(-1) ?? body.y) - body.y };
}

/** The column (from 1) a cell key sits in, for the overflow message. */
export const columnOfKey = (key: string): number => Number(key.split('/')[2]) + 1;
