import { z } from 'zod';
import { nonEmptyText } from './refinements.ts';
import { seriesLookSchema } from './seriesSchema.ts';

const seriesTitle = z
  .object({ type: z.literal('series-title'), question: nonEmptyText.max(90), name: nonEmptyText.max(60).optional(), look: seriesLookSchema.optional() })
  .strict();

/** The scenes of a series (the title card of an episode). */
export const seriesSceneSchemas = [seriesTitle] as const;
