import { z } from 'zod';
import { BLOCKS, EPISODE_MODES, PART_STATUSES, SUMMARY_LIMIT } from '../../domain/episode/episodeTypes.ts';
import { nonEmptyText } from './refinements.ts';

export const lineRangeSchema = z.object({ from: nonEmptyText, to: nonEmptyText }).strict();
const published = z.object({ at: nonEmptyText, lines: nonEmptyText, voices: nonEmptyText }).strict();

const part = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,32}$/, 'use letras minúsculas, números e hífen (até 32)'),
    from: nonEmptyText,
    to: nonEmptyText,
    status: z.enum(PART_STATUSES),
    published: published.optional(),
  })
  .strict();

const blocks = z.object(Object.fromEntries(BLOCKS.map((block) => [block, lineRangeSchema.optional()]))).strict();

export const episodeSchema = z
  .object({
    version: z.literal(1),
    mode: z.enum(EPISODE_MODES).optional(),
    blocks: blocks.optional(),
    parts: z.array(part),
    summary: z.object({ text: z.string().max(SUMMARY_LIMIT), through: nonEmptyText }).strict().optional(),
  })
  .strict();
