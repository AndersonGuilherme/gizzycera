import { z } from 'zod';
import { AUDIENCES } from '../../domain/project/Audience.ts';
import { PACINGS } from '../../domain/shot/Pacing.ts';
import { DRAWINGS, EMBLEMS, GAUGE_KINDS } from '../../domain/series/Series.ts';
import { characterIdSchema, colorSchema, nonEmptyText } from './refinements.ts';
import { musicChoiceSchema } from './musicChoiceSchema.ts';

const PATH_MESSAGE = '"series" é um caminho relativo para um .json (no máximo um "../" no começo)';
const ABSOLUTE = /^([/\\]|[a-zA-Z]:)/;
const isSeriesPath = (path: string): boolean => {
  const rest = path.startsWith('../') ? path.slice(3) : path;
  return path.endsWith('.json') && !ABSOLUTE.test(rest) && !rest.split(/[\\/]/).includes('..');
};

/** The `series` of project.json: a `.json` next to the project folder or one level up. */
export const seriesPathSchema = z.string().refine(isSeriesPath, { message: PATH_MESSAGE });

export const seriesLookSchema = z
  .object({ background: colorSchema, accent: colorSchema, text: colorSchema, emblem: z.enum(EMBLEMS).optional() })
  .strict();

/** The series' own look also says how its episodes are drawn (a title card's look does not). */
const seriesFileLookSchema = seriesLookSchema.extend({ drawing: z.enum(DRAWINGS).optional() }).strict();

const gauge = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]{0,23}$/, 'use letras minúsculas, números e hífen (até 24, começando por letra)'),
    kind: z.enum(GAUGE_KINDS),
    label: z.string().min(1).max(24),
    max: z.number().min(1).max(1_000_000).optional(),
    emblem: z.enum(EMBLEMS).optional(),
  })
  .strict()
  .refine((value) => value.max === undefined || value.kind === 'meter', { message: '"max" só vale para um medidor (meter)', path: ['max'] });

const uniqueIds = (gauges: readonly { id: string }[]): boolean => new Set(gauges.map((item) => item.id)).size === gauges.length;

export const seriesSchema = z
  .object({
    version: z.literal(1),
    name: nonEmptyText.max(60),
    look: seriesFileLookSchema.optional(),
    audience: z.enum(AUDIENCES).optional(),
    pacing: z.enum(PACINGS).optional(),
    music: musicChoiceSchema.optional(),
    cast: z.array(characterIdSchema).optional(),
    gauges: z.array(gauge).max(3).refine(uniqueIds, { message: 'ids de medidor repetidos' }).optional(),
  })
  .strict();

export type SeriesSchemaJson = z.infer<typeof seriesSchema>;
