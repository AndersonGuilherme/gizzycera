import { z } from 'zod';
import { EXPRESSIONS } from '../../domain/cast/PoseAndExpression.ts';
import { BODY_ANCHORS } from '../../domain/character/BodyAnchors.ts';
import { CONTACT_RESPONSES, TOUCH_KINDS } from '../../domain/script/StageElements.ts';
import { characterIdSchema } from './refinements.ts';

const reactionSchema = z.object({ expression: z.enum(EXPRESSIONS).optional(), body: z.enum(CONTACT_RESPONSES).optional() }).strict();

/** A touch: who reaches whom, how, where and with which held prop; and how the touched one answers. */
export const touchSchema = z
  .object({
    by: characterIdSchema,
    target: characterIdSchema,
    kind: z.enum(TOUCH_KINDS),
    at: z.enum(BODY_ANCHORS).optional(),
    with: characterIdSchema.optional(),
    reaction: reactionSchema.optional(),
  })
  .strict();

/** Two characters, in order: exactly two ids. */
const twoCharacters = z.tuple([characterIdSchema, characterIdSchema]);
export const releaseSchema = twoCharacters;
export const pairSchema = z.object({ between: twoCharacters }).strict();
/** A high-five: the pair, and whether a pop plays where their hands meet. */
export const highFiveSchema = z.object({ between: twoCharacters, pop: z.boolean().optional() }).strict();
