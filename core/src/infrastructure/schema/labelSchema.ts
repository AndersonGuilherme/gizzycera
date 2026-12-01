import { z } from 'zod';
import { LONGEST_LABEL } from '../../domain/stage/ObjectLabel.ts';
import { nonEmptyText } from './refinements.ts';

const share = z.number().min(0).max(1);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'cor inválida (use #rrggbb)');
const text = nonEmptyText.max(LONGEST_LABEL);

// The area is a share of the object's box and stays inside it.
const areaSchema = z
  .object({ x: share, y: share, width: share, height: share })
  .strict()
  .refine((area) => area.x + area.width <= 1 && area.y + area.height <= 1, { message: 'a área do rótulo sai do objeto' });

/** Short text on a prop (a number, a year, a name): see `ObjectLabel`. */
export const labelSchema = z.object({ text, area: areaSchema.optional(), color: color.optional(), card: z.literal(true).optional() }).strict();

/** A name badge on a character's chest. */
export const badgeSchema = z.object({ text, color: color.optional() }).strict();
