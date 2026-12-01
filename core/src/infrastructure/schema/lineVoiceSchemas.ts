import { z } from 'zod';
import { sfxSchema } from './lineEnums.ts';

/** The longest voice direction of a line, in characters: a short intention, not a paragraph. */
export const DIRECTION_MAX = 120;

/** How the voice says a line: free text, short ("desanimado, evitando olhar para a Nina; pequena pausa antes"). */
export const directionSchema = z
  .string()
  .max(DIRECTION_MAX, `a direção da fala tem no máximo ${DIRECTION_MAX} caracteres`)
  .refine((text) => text.trim().length > 0, 'a direção da fala não pode ficar vazia');

/** A line performed by a sound effect instead of a voice (a sneeze): `{ "sfx": "sneeze-big" }`. */
export const performerSchema = z.object({ sfx: sfxSchema }).strict();
