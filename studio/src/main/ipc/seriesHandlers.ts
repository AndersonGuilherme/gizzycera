import { z } from 'zod';
import type { ChannelName, RequestOf } from '../../shared/contract.ts';
import { SERIES_ID } from '../../shared/series.ts';
import type { SeriesService } from '../services/SeriesService.ts';
import { translate } from '../text.ts';
import type { Handlers } from './registry.ts';

type SeriesChannel = Extract<ChannelName, `series.${string}`>;

// The series itself is checked by core's schema in the service: here that it is there, plain JSON and small.
const MAX_SERIES_CHARACTERS = 20_000;
const jsonLength = (value: unknown): number | undefined => {
  try {
    return JSON.stringify(value)?.length;
  } catch {
    return undefined;
  }
};
const series = z.unknown()
  .refine((value) => value !== undefined, { error: () => translate('series.missing'), abort: true })
  .refine((value) => (jsonLength(value) ?? Infinity) <= MAX_SERIES_CHARACTERS, { error: () => translate('series.tooLarge') });

/** The series channels' payloads: nothing to list; a series and maybe its id (a plain name, never a path) to save. */
export const SERIES_SCHEMAS = {
  'series.list': z.object({}).strict(),
  'series.save': z.object({ id: z.string().regex(SERIES_ID).optional(), series }).strict(),
} as unknown as { readonly [Name in SeriesChannel]: z.ZodType<RequestOf<Name>> };

/** The series channels, each to its service call. */
export function seriesHandlers(service: SeriesService): Pick<Handlers, SeriesChannel> {
  return {
    'series.list': () => service.list(),
    'series.save': (request) => service.save(request),
  };
}
