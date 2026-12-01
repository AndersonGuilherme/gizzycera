/** The hands a document is written in (1 to 4): each is the bundled Nunito with its own slant, weight and ink. */
export const HANDS = [1, 2, 3, 4] as const;
export type Hand = (typeof HANDS)[number];

/** The limits of a document (what fits a page in both aspects). */
export const DOCUMENT_LIMITS = { title: 60, columns: 4, column: 24, rows: 6, cell: 40, lines: 6, line: 60, notes: 4, note: 40 } as const;

/** A table cell: its text (absent with `blank`, a cell left empty on purpose), struck through, in a hand (absent: print). */
export type DocumentCell = Readonly<{ text?: string; struck?: true; blank?: true; hand?: Hand }>;
export type DocumentRow = Readonly<{ cells: readonly DocumentCell[] }>;
/** A written line under the table: struck through, or `added` (squeezed in later, under the line before). */
export type DocumentLine = Readonly<{ text: string; struck?: true; hand?: Hand; added?: true }>;
/** A margin note, at the left or the right of the page, with an arrow toward the page when `arrow`. */
export type DocumentNote = Readonly<{ text: string; side: 'left' | 'right'; arrow?: true; hand?: Hand }>;

/** One page: a title, a table (its column heads and rows), written lines and margin notes, all drawn by the engine. */
export type DocumentPage = Readonly<{
  title?: string;
  columns?: readonly string[];
  rows?: readonly DocumentRow[];
  lines?: readonly DocumentLine[];
  notes?: readonly DocumentNote[];
}>;

/**
 * A document insert: one page, or two `pages` (side by side in 16:9, one above the other in 9:16). `large`: a short
 * document in big type, to read on a phone (it comes down to the usual sizes when its words do not fit big).
 */
export type InsertDocument = DocumentPage & Readonly<{ pages?: readonly [DocumentPage, DocumentPage]; large?: true }>;

/** The pages a document shows, in order. */
export const pagesOf = (document: InsertDocument): readonly DocumentPage[] => document.pages ?? [document];
