import { z } from 'zod';
import { LONGEST_PHOTO_CAPTION, MOST_SHEET_COLUMNS, SCREEN_KINDS, type StoryScreen } from '../../domain/script/StoryScreens.ts';
import { characterIdSchema, nonEmptyText } from './refinements.ts';

const MOST_BUBBLES = 4;
const [PHONE, MESSAGE, NEWS] = SCREEN_KINDS;
// A photo or a sheet fills the glass alone; bubbles under a video tile stay allowed, as they were before photos and sheets.
const ALONE = ['photo', 'sheet'] as const;
const OTHERS = ['bubbles', 'video', ...ALONE] as const;

const name = nonEmptyText.max(24);
const line = nonEmptyText.max(60);
const side = z.enum(['left', 'right']).optional();

const bubbleSchema = z.object({ from: z.enum(['me', 'them']), text: line }).strict();
const statusSchema = z.object({ battery: z.number().int().min(0).max(100).optional(), signal: z.literal(false).optional(), dark: z.literal(true).optional() }).strict();
const photoSchema = z.object({ drawing: characterIdSchema, caption: nonEmptyText.max(LONGEST_PHOTO_CAPTION).optional() }).strict();
const sheetSchema = z
  .object({ columns: z.array(nonEmptyText.max(24)).min(1).max(MOST_SHEET_COLUMNS), highlight: z.number().int().min(0).optional() })
  .strict()
  .refine((sheet) => sheet.highlight === undefined || sheet.highlight < sheet.columns.length, { message: '"highlight" é o índice de uma coluna (a partir de 0)', path: ['highlight'] });

const has = (phone: Readonly<Record<string, unknown>>) => (key: string): boolean => phone[key] !== undefined;
const oneContent = (phone: Readonly<Record<string, unknown>>): boolean => !ALONE.some(has(phone)) || OTHERS.filter(has(phone)).length === 1;

const phoneSchema = z
  .object({
    kind: z.literal(PHONE),
    large: z.literal(true).optional(),
    owner: name.optional(),
    status: statusSchema.optional(),
    bubbles: z.array(bubbleSchema).max(MOST_BUBBLES).optional(),
    notification: z.object({ app: name, text: line }).strict().optional(),
    video: z.object({ title: nonEmptyText.max(40) }).strict().optional(),
    photo: photoSchema.optional(),
    sheet: sheetSchema.optional(),
    side,
  })
  .strict()
  .refine(oneContent, { message: 'o telefone mostra só um de bubbles, video, photo ou sheet por vez (bubbles com video ainda vale)' });

const messageSchema = z.object({ kind: z.literal(MESSAGE), from: name, text: line, side }).strict();

const newsSchema = z.object({ kind: z.literal(NEWS), source: name, headline: nonEmptyText.max(80), side }).strict();

/** A screen of the story (see `StoryScreens`): the phone, the message card or the news card. */
export const screenSchema: z.ZodType<StoryScreen, unknown> = z.discriminatedUnion('kind', [phoneSchema, messageSchema, newsSchema]);
