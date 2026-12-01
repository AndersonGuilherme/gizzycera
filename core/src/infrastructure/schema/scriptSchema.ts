import { z } from 'zod';
import { GAZES } from '../../domain/script/Line.ts';
import { expressionSchema, poseSchema, sfxSchema } from './lineEnums.ts';
import { backgroundSchema, sceneSchema } from './sceneSchema.ts';
import { cameraSchema } from './sceneElementSchemas.ts';
import { LineId } from '../../domain/values/LineId.ts';
import { stageChangeShape } from './stageSchemas.ts';
import { characterIdSchema, nonEmptyText, validatedByDomain } from './refinements.ts';
import { shotSchema } from './shotSchema.ts';
import { screenSchema } from './screenSchema.ts';
import { musicChoiceSchema } from './musicChoiceSchema.ts';
import { crowdSchema } from './crowdSchema.ts';
import { directionSchema, performerSchema, textUnlessSilent } from './lineVoiceSchemas.ts';
import { gaugeValuesSchema } from './gaugeValuesSchema.ts';
import { beatInsertSchema, insertSchema } from './insertSchema.ts';

const pose = poseSchema;
const expression = expressionSchema;
const look = z.enum(GAZES);
const sfx = sfxSchema;

const reactionSchema = z
  .object({ expression: expression.optional(), pose: pose.optional(), look: look.optional() })
  .strict();

// The other scene fields a beat changes pass through; its background is checked like a scene's (the image path rules), and
// so is its camera (the check measures the shakes a beat asks for) and its crowd (only the fields that change, e.g. its mood).
// Its gauges change at its frame, with the values a line takes (to count along with an action); its insert too (null takes it away).
const beatShape = { expression: expression.optional(), pose: pose.optional(), sfx: sfx.optional(), background: backgroundSchema.optional(), camera: cameraSchema.optional(), shot: shotSchema.optional(), screen: screenSchema.optional(), crowd: crowdSchema.partial().strict().optional(), gauges: gaugeValuesSchema.optional(), ...stageChangeShape };
const beatSchema = z.object({ ...beatShape, insert: beatInsertSchema.optional() }).passthrough();
const authoredBeatSchema = z.object(beatShape).passthrough();

const holdSchema = z.object({ seconds: z.number().positive(), label: z.string() }).strict();

// A line's fields before and after its beats (the order the AI's reference shows them in).
const lineOpening = {
  // The id names files (voice/<id>.wav): the domain keeps it a plain file name.
  id: validatedByDomain((text) => LineId.of(text)),
  chapter: z.number().int().min(1),
  speaker: characterIdSchema,
  // Empty only on a silent line (performedBy silence), whose text is never heard nor shown: it places the beats.
  text: z.string(),
  pronunciation: nonEmptyText.optional(),
  pose: pose.optional(),
  expression: expression.optional(),
  look: look.optional(),
  reaction: reactionSchema.optional(),
  scene: sceneSchema.optional(),
};
const lineClosing = {
  holdAfter: holdSchema.optional(),
  // The reading hold when the line opens a scene: seconds, or false for none (absent: automatic, for code).
  reading: z.union([z.number().min(0), z.literal(false)]).optional(),
  sfx: sfx.optional(),
  // Changes the music bed from the start of the line (false: stops it).
  music: musicChoiceSchema.optional(),
  shot: shotSchema.optional(),
  gauges: gaugeValuesSchema.optional(),
  direction: directionSchema.optional(),
  // A line a sound effect performs (a sneeze), or a silence (an action, an end card): no voice is made.
  performedBy: performerSchema.optional(),
  ...stageChangeShape,
};
const lineShapeOf = <Beat extends z.ZodType>(beat: Beat) => ({ ...lineOpening, beats: z.array(beat).optional(), ...lineClosing });

// A full-frame insert over the stage for the line (a beat's changes it, or takes it away with null): the scene run goes on under it.
// Its translation (a line in another language) is shown under the caption and never spoken; the script AI writes none.
export const lineSchema = z.object({ ...lineShapeOf(beatSchema), insert: insertSchema.optional(), translation: nonEmptyText.optional() }).strict().superRefine(textUnlessSilent);

/** A line as the script AI writes it: no full-frame insert (its drawings and documents are staged by hand or by a generator). */
export const authoredLineSchema = z.object(lineShapeOf(authoredBeatSchema)).strict().superRefine(textUnlessSilent);

export type LineJson = z.infer<typeof lineSchema>;

type RawScript = { chapters: string[]; lines: LineJson[] };

function existingChapters(script: RawScript, context: z.RefinementCtx): void {
  const total = script.chapters.length;
  script.lines.forEach((line, index) => {
    if (line.chapter <= total) return;
    const message = `capítulo ${line.chapter} não existe (há ${total})`;
    context.addIssue({ code: 'custom', path: ['lines', index, 'chapter'], message });
  });
}

function uniqueIds(script: RawScript, context: z.RefinementCtx): void {
  script.lines.forEach((line, index) => {
    if (script.lines.findIndex((other) => other.id === line.id) === index) return;
    context.addIssue({ code: 'custom', path: ['lines', index, 'id'], message: `id "${line.id}" repetido` });
  });
}

export const scriptSchema = z
  .object({ chapters: z.array(nonEmptyText).min(1), lines: z.array(lineSchema).min(1) })
  .strict()
  .superRefine(existingChapters)
  .superRefine(uniqueIds);

export type ScriptJson = z.infer<typeof scriptSchema>;

/** The script as the AI writes it (its JSON schema is the answer reference; the answer is loaded with `scriptSchema`). */
export const authoredScriptSchema = z.object({ chapters: scriptSchema.shape.chapters, lines: z.array(authoredLineSchema).min(1) }).strict();
