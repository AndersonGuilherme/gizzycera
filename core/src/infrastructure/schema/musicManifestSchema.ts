import { z } from 'zod';
import { AUDIENCES } from '../../domain/project/Audience.ts';
import { MOODS } from '../../domain/music/MusicTrack.ts';

const text = z.string().min(1);

const trackSchema = z
  .object({
    id: text,
    names: z.object({ 'pt-BR': text, en: text }).strict(),
    moods: z.array(z.enum(MOODS)).min(1),
    seconds: z.number().positive(),
    loopable: z.boolean(),
    audiences: z.array(z.enum(AUDIENCES)).min(1),
    defaultFor: z.array(z.enum(AUDIENCES)).optional(),
    file: text,
    source: text,
    author: text.optional(),
    licence: z.enum(['CC0-1.0', 'own']),
    url: text.optional(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();

export const musicManifestSchema = z.object({ tracks: z.array(trackSchema) }).strict();
