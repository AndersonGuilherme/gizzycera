import { z } from 'zod';
import { SHOT_TYPES } from '../../domain/shot/ShotType.ts';
import { characterIdSchema } from './refinements.ts';

// Which `who` each type needs, and whether its ids are on stage, is for the check: the schema only shapes it.
export const shotSchema = z
  .object({ type: z.enum(SHOT_TYPES), who: z.union([characterIdSchema, z.tuple([characterIdSchema, characterIdSchema])]).optional() })
  .strict();
