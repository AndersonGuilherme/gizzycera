import { z } from 'zod';
import { currentRigId } from '../../domain/cast/formerRigIds.ts';
import { EXPRESSIONS } from '../../domain/cast/PoseAndExpression.ts';
import { characterIdSchema, nonEmptyText } from './refinements.ts';

/**
 * Only the parameter types are checked here; the rig catalog validates each one (see `rigParameters.ts`).
 * `rig` is optional only for the narrator (a voice without a body); a former rig id (`giz`) reads as the rig it is now.
 */
export const characterSchema = z
  .object({
    id: characterIdSchema,
    name: nonEmptyText,
    rig: nonEmptyText.transform(currentRigId).optional(),
    parameters: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
    voice: z
      .object({ id: nonEmptyText, style: nonEmptyText.optional(), pitch: z.number().min(-6).max(6).optional(), paceScale: z.number().min(0.5).max(1.2).optional() })
      .strict(),
    personality: z.string().optional(),
    defaultExpression: z.enum(EXPRESSIONS),
  })
  .strict();

export type CharacterJson = z.infer<typeof characterSchema>;
