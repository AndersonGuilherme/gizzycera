import { z } from 'zod';
import { backgroundSchema } from './backgroundSchema.ts';
import { characterIdSchema, nonEmptyText } from './refinements.ts';
import { seriesLookSchema } from './seriesSchema.ts';

const MOST_ON_THE_CARD = 3;

const seriesTitle = z
  .object({
    type: z.literal('series-title'),
    question: nonEmptyText.max(90),
    name: nonEmptyText.max(60).optional(),
    look: seriesLookSchema.optional(),
    background: backgroundSchema.optional(),
    cast: z.array(characterIdSchema).max(MOST_ON_THE_CARD).optional(),
  })
  .strict();

/** The scenes of a series (the title card of an episode). */
export const seriesSceneSchemas = [seriesTitle] as const;
