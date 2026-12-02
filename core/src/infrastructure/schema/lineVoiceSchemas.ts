import { z } from 'zod';
import { sfxSchema } from './lineEnums.ts';
import { SILENCE_SECONDS } from '../../domain/script/Performer.ts';
import { CLIP_NAMES } from '../../domain/series/SeriesClips.ts';

/** The longest voice direction of a line, in characters: a short intention, not a paragraph. */
export const DIRECTION_MAX = 120;

/** How the voice says a line: free text, short ("desanimado, evitando olhar para a Nina; pequena pausa antes"). */
export const directionSchema = z
  .string()
  .max(DIRECTION_MAX, `a direção da fala tem no máximo ${DIRECTION_MAX} caracteres`)
  .refine((text) => text.trim().length > 0, 'a direção da fala não pode ficar vazia')
  // It goes into the voice instruction: one plain line, with nothing that reads as a model's own markers.
  .refine((text) => !/\p{Cc}/u.test(text), 'a direção da fala não pode ter quebra de linha nem caracteres de controle')
  .refine((text) => !text.includes('<|'), 'a direção da fala não pode ter "<|"');

const silenceSchema = z.number().min(SILENCE_SECONDS.min).max(SILENCE_SECONDS.max);

const oneOf = (performer: Readonly<Record<string, unknown>>): boolean => ['sfx', 'silence', 'clip'].filter((key) => performer[key] !== undefined).length === 1;

/**
 * What performs a line instead of a voice, exactly one of: a sound effect (a sneeze, `{ "sfx": "sneeze-big" }`), a
 * silence of 0.5 to 6 seconds (`{ "silence": 3 }`), for an action or an end card on screen with no speech, or one of the
 * series' clips (`{ "clip": "opening" }`), played full screen for its own length.
 */
export const performerSchema = z
  .object({ sfx: sfxSchema.optional(), silence: silenceSchema.optional(), clip: z.enum(CLIP_NAMES).optional() })
  .strict()
  .refine(oneOf, 'use "sfx", "silence" ou "clip" (um dos três)');

type TextAndPerformer = Readonly<{ text: string; performedBy?: Readonly<{ silence?: number; clip?: string }> }>;

/** Only a silent line (or a clip) may have an empty text: any other line says (or shows) its text. */
export function textUnlessSilent(line: TextAndPerformer, context: z.RefinementCtx): void {
  if (line.text.length > 0 || line.performedBy?.silence !== undefined || line.performedBy?.clip !== undefined) return;
  context.addIssue({ code: 'custom', path: ['text'], message: 'não pode ser vazio (só uma fala silenciosa, com performedBy silence, fica sem texto)' });
}
