import { z } from 'zod';
import { lineRangeSchema } from './episodeSchema.ts';

/** Line ids, inclusive: where a block starts and ends. */
export const rangeSchema = lineRangeSchema;

/** The blocks around the parts of a whole episode, as the AI gives them: the hook, the title card and the closing. */
export const blocksSchema = z.object({ hook: rangeSchema, title: rangeSchema, closing: rangeSchema }).strict();
