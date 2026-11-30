import { z } from 'zod';
import { nonEmptyText } from './refinements.ts';

/**
 * A music bed choice (project or line): a pack `track`, an own `file` of the project, a `volume` factor, or `false` for
 * none. Only the shape is checked here: the `check` names an unknown track, a file outside the project and a volume out
 * of range, so the person sees all of them at once.
 */
export const musicChoiceSchema = z.union([
  z.literal(false),
  z.object({ track: nonEmptyText.optional(), file: nonEmptyText.optional(), volume: z.number().optional() }).strict(),
]);
