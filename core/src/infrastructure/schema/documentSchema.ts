import { z } from 'zod';
import { DOCUMENT_LIMITS, HANDS, type InsertDocument } from '../../domain/insert/Document.ts';
import { nonEmptyText } from './refinements.ts';

const LIMITS = DOCUMENT_LIMITS;
const hand = z.union(HANDS.map((each) => z.literal(each)) as [z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>, z.ZodLiteral<4>]).optional();

// A cell has a text, or is left blank on purpose (then it has none).
const cellSchema = z
  .object({ text: nonEmptyText.max(LIMITS.cell).optional(), struck: z.literal(true).optional(), blank: z.literal(true).optional(), hand })
  .strict()
  .refine((cell) => (cell.blank === true) !== (cell.text !== undefined), { message: 'uma célula tem "text" ou "blank": true (um dos dois)' });

const rowSchema = z.object({ cells: z.array(cellSchema).min(1).max(LIMITS.columns) }).strict();
const lineSchema = z.object({ text: nonEmptyText.max(LIMITS.line), struck: z.literal(true).optional(), hand, added: z.literal(true).optional() }).strict();
const noteSchema = z.object({ text: nonEmptyText.max(LIMITS.note), side: z.enum(['left', 'right']), arrow: z.literal(true).optional(), hand }).strict();

const pageShape = {
  title: nonEmptyText.max(LIMITS.title).optional(),
  columns: z.array(nonEmptyText.max(LIMITS.column)).min(1).max(LIMITS.columns).optional(),
  rows: z.array(rowSchema).max(LIMITS.rows).optional(),
  lines: z.array(lineSchema).max(LIMITS.lines).optional(),
  notes: z.array(noteSchema).max(LIMITS.notes).optional(),
};

const pageSchema = z.object(pageShape).strict();

const ON_PAGES = 'com "pages", o conteúdo vai nas páginas (não ao lado delas)';

/** A document insert (see `Document.ts`): one page, or two `pages` and nothing else beside them but `large` (big type). */
export const documentSchema: z.ZodType<InsertDocument, unknown> = z
  .object({ ...pageShape, pages: z.tuple([pageSchema, pageSchema]).optional(), large: z.literal(true).optional() })
  .strict()
  .refine((document) => document.pages === undefined || Object.keys(document).every((key) => key === 'pages' || key === 'large'), { message: ON_PAGES });
