import { pagesOf, type DocumentPage, type InsertDocument } from './Document.ts';

/** A changed document writes its new text on in this many frames: a reveal from the left, never a fade or a flash (W5). */
export const WRITE_FRAMES = 12;

/** What a beat's new document writes on: the items whose words are new, and those that are only struck now. */
export type WriteOn = Readonly<{ texts: ReadonlySet<string>; strikes: ReadonlySet<string> }>;

type Written = Readonly<{ text?: string; struck?: boolean }>;
const NOTHING: WriteOn = { texts: new Set(), strikes: new Set() };

// Every item of a page by its layout key (`p<page>/<key>`), with its words and whether it is struck.
function itemsOf(page: DocumentPage, index: number): [string, Written][] {
  const at = (key: string, item: Written): [string, Written] => [`p${index}/${key}`, item];
  return [
    ...(page.title === undefined ? [] : [at('title', { text: page.title })]),
    ...(page.columns ?? []).map((text, column) => at(`head/${column}`, { text })),
    ...(page.rows ?? []).flatMap(({ cells }, row) => cells.map((cell, column) => at(`cell/${row}/${column}`, { text: cell.text, struck: cell.struck }))),
    ...(page.lines ?? []).map((line, order) => at(`line/${order}`, { text: line.text, struck: line.struck })),
    ...(page.notes ?? []).map((note, order) => at(`note/${order}`, { text: note.text })),
  ];
}

const flat = (document: InsertDocument): ReadonlyMap<string, Written> => new Map(pagesOf(document).flatMap(itemsOf));

/**
 * What changes from the document before to this one: its new or rewritten words, and the words that are only struck
 * now. Without a document before, nothing writes on: the insert itself cuts in.
 */
export function writeOnOf(before: InsertDocument | undefined, now: InsertDocument): WriteOn {
  if (before === undefined) return NOTHING;
  const [old, current] = [flat(before), flat(now)];
  const changed = [...current].filter(([key, item]) => item.text !== undefined && old.get(key)?.text !== item.text).map(([key]) => key);
  const struck = [...current].filter(([key, item]) => item.struck && !changed.includes(key) && !old.get(key)?.struck).map(([key]) => key);
  return { texts: new Set(changed), strikes: new Set(struck) };
}

/** How much of a written-on item shows, `sinceChange` frames after the beat: 0 to 1 over `WRITE_FRAMES`. */
export const writtenShare = (sinceChange: number): number => Math.max(0, Math.min(1, sinceChange / WRITE_FRAMES));
