import { z } from 'zod';
import { SCREEN_KINDS, type StoryScreen } from '../../domain/script/StoryScreens.ts';
import { nonEmptyText } from './refinements.ts';

const MOST_BUBBLES = 4;
const [PHONE, MESSAGE, NEWS] = SCREEN_KINDS;

const name = nonEmptyText.max(24);
const line = nonEmptyText.max(60);
const side = z.enum(['left', 'right']).optional();

const bubbleSchema = z.object({ from: z.enum(['me', 'them']), text: line }).strict();

const phoneSchema = z
  .object({
    kind: z.literal(PHONE),
    owner: name.optional(),
    bubbles: z.array(bubbleSchema).max(MOST_BUBBLES).optional(),
    notification: z.object({ app: name, text: line }).strict().optional(),
    video: z.object({ title: nonEmptyText.max(40) }).strict().optional(),
    side,
  })
  .strict();

const messageSchema = z.object({ kind: z.literal(MESSAGE), from: name, text: line, side }).strict();

const newsSchema = z.object({ kind: z.literal(NEWS), source: name, headline: nonEmptyText.max(80), side }).strict();

/** A screen of the story (see `StoryScreens`): the phone, the message card or the news card. */
export const screenSchema: z.ZodType<StoryScreen, unknown> = z.discriminatedUnion('kind', [phoneSchema, messageSchema, newsSchema]);
