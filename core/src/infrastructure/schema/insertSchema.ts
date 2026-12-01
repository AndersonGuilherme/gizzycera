import { z } from 'zod';
import { INSERT_MOTIONS, INSERT_PAPERS, LABEL_CORNERS, LONGEST_INSERT_LABEL, MOST_INSERT_DRAWINGS } from '../../domain/script/Insert.ts';
import { characterIdSchema, nonEmptyText } from './refinements.ts';
import { documentSchema } from './documentSchema.ts';

const share = z.number().min(0).max(1);

const drawingSchema = z
  .object({ id: characterIdSchema, x: share.optional(), y: share.optional(), scale: z.number().positive().max(3).optional(), motion: z.enum(INSERT_MOTIONS).optional() })
  .strict();

const labelSchema = z.object({ text: nonEmptyText.max(LONGEST_INSERT_LABEL), corner: z.enum(LABEL_CORNERS).optional() }).strict();

/** A full-frame insert (see `Insert.ts`): its paper, up to four library drawings, a corner label and a document. */
export const insertSchema = z
  .object({
    paper: z.enum(INSERT_PAPERS),
    drawings: z.array(drawingSchema).max(MOST_INSERT_DRAWINGS, `no máximo ${MOST_INSERT_DRAWINGS} desenhos num insert`).optional(),
    label: labelSchema.optional(),
    document: documentSchema.optional(),
  })
  .strict();

/** A beat's insert: a new one, or `null` to take the line's away. */
export const beatInsertSchema = insertSchema.nullable();
