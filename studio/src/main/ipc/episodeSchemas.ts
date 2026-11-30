import { z } from 'zod';
import type { ChannelName, RequestOf } from '../../shared/contract.ts';
import { translate } from '../text.ts';

const folder = z.string().trim().min(1, { error: () => translate('errors.emptyFolder') });
// More parts than any episode has is still a number core answers for ("a parte N não existe").
const part = z.number().int().min(1).max(999);

/** The cut of an episode to render: one part (9:16) or the full episode (16:9). */
export const RENDER_CUT = z.union([z.object({ part }).strict(), z.object({ full: z.literal(true) }).strict()]);

// The episode itself is checked by core (its schema, then its parts against the saved script): here that it is there,
// that it is JSON at all (a cycle or a BigInt is not: never an exception out of the schema) and its size.
const MAX_EPISODE_CHARACTERS = 200_000;

function jsonLength(value: unknown): number | undefined {
  try {
    return JSON.stringify(value)?.length;
  } catch {
    return undefined;
  }
}

const episode = z.unknown()
  .refine((value) => value !== undefined, { error: () => translate('episode.missing'), abort: true })
  .refine((value) => jsonLength(value) !== undefined, { error: () => translate('episode.invalid'), abort: true })
  .refine((value) => (jsonLength(value) ?? 0) <= MAX_EPISODE_CHARACTERS, { error: () => translate('episode.tooLarge') });

type EpisodeChannel = Extract<ChannelName, `episode.${string}`>;

/** The episode panel's payloads: a folder (granted, checked by the service), a part number, an episode for core to check. */
export const EPISODE_SCHEMAS: { readonly [Name in EpisodeChannel]: z.ZodType<RequestOf<Name>> } = {
  'episode.read': z.object({ folder }).strict(),
  'episode.publish': z.object({ folder, part }).strict(),
  'episode.save': z.object({ folder, episode }).strict(),
};
