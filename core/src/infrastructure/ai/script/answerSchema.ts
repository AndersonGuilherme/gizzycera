import { z } from 'zod';
import { CAPTION_STYLES } from '../../../domain/project/Project.ts';
import { MOTION_MODES } from '../../../domain/camera/MotionMode.ts';
import { blocksSchema, rangeSchema } from '../../schema/blocksSchema.ts';
import { characterSchema } from '../../schema/characterSchema.ts';
import { characterIdSchema, nonEmptyText } from '../../schema/refinements.ts';
import { cameraSchema, pointSchema } from '../../schema/sceneElementSchemas.ts';
import { backgroundSchema } from '../../schema/sceneSchema.ts';
import { authoredLineSchema, authoredScriptSchema } from '../../schema/scriptSchema.ts';
import { expressionSchema, poseSchema, sfxSchema } from '../../schema/lineEnums.ts';
import { shotSchema } from '../../schema/shotSchema.ts';
import { screenSchema } from '../../schema/screenSchema.ts';
import { crowdSchema } from '../../schema/crowdSchema.ts';
import { gaugeValuesSchema } from '../../schema/gaugeValuesSchema.ts';
import { highFiveSchema, pairSchema, touchSchema } from '../../schema/contactSchemas.ts';
import { extraChangeSchema, moveSchema, placeSchema, propChangeSchema, targetSchema, windSchema } from '../../schema/stageSchemas.ts';

/** What the AI may choose for the music bed: one of the offered tracks (never an own file or a volume), or none. */
const offeredMusic = (tracks: readonly [string, ...string[]]) => z.union([z.literal(false), z.object({ track: z.enum(tracks) }).strict()]);

const projectOf = (music?: ReturnType<typeof offeredMusic>) =>
  z.object({ title: nonEmptyText, captionStyle: z.enum(CAPTION_STYLES).optional(), motion: z.enum(MOTION_MODES).optional(), ...(music ? { music: music.optional() } : {}) }).strict();

// The script with each line's music limited to the offered tracks (the same chapters and line rules); the AI writes no inserts.
const scriptOf = (music: ReturnType<typeof offeredMusic>) => z.object({ chapters: authoredScriptSchema.shape.chapters, lines: z.array(authoredLineSchema.safeExtend({ music: music.optional() })).min(1) }).strict();

/** What else the answer may carry besides the project, the cast and the script. */
export type AnswerOptions = Readonly<{ episode?: boolean }>;

/**
 * The answer the text AI gives, built from the real schemas: the project fields the AI chooses, the cast (a preset id
 * or a whole character) and the script. Only its JSON schema is sent; the answer itself is validated by loading it.
 * `tracks`: the music ids the AI is offered (those that suit the audience); the answer accepts no other, and none when
 * no track is offered. `episode`: a whole long episode, whose answer also gives its blocks (hook, title, closing).
 */
export function answerSchemaFor(tracks: readonly string[] = [], options: AnswerOptions = {}) {
  const [first, ...rest] = tracks;
  const music = first === undefined ? undefined : offeredMusic([first, ...rest]);
  const episode = options.episode ? { episode: blocksSchema } : {};
  return z.object({ project: projectOf(music), cast: z.array(z.union([characterIdSchema, characterSchema])).min(1), script: music ? scriptOf(music) : authoredScriptSchema, ...episode }).strict();
}

export const answerSchema = answerSchemaFor();

// The parts a line, a scene and a beat share are written once, under "$defs", and referred to by name.
const SHARED = z.registry<{ id: string }>();
const SHARED_PARTS: ReadonlyArray<[z.ZodType, string]> = [
  [pointSchema, 'point'], [placeSchema, 'place'], [targetSchema, 'target'], [cameraSchema, 'camera'], [backgroundSchema, 'background'],
  [propChangeSchema, 'propChange'], [extraChangeSchema, 'extraChange'], [moveSchema, 'move'], [windSchema, 'wind'],
  [touchSchema, 'touch'], [pairSchema, 'pair'], [highFiveSchema, 'highFive'], [shotSchema, 'shot'], [screenSchema, 'screen'],
  [rangeSchema, 'range'], [sfxSchema, 'sfx'], [poseSchema, 'pose'], [expressionSchema, 'expression'], [crowdSchema, 'crowd'],
  [gaugeValuesSchema, 'gauges'],
];
SHARED_PARTS.forEach(([schema, id]) => SHARED.add(schema, { id }));

// Noise for a reader: the meta-schema URL, the "safe integer" bound zod puts on every integer, the "no other keys" every
// object carries (the prompt says it once), the string keys of a map (JSON keys always are) and the "string" type of a
// list of names or of a fixed name.
const DROPPED: Readonly<Record<string, unknown>> = { $schema: undefined, maximum: Number.MAX_SAFE_INTEGER, additionalProperties: false, propertyNames: { type: 'string' } };

const same = (value: unknown, expected: unknown) => expected === undefined || JSON.stringify(value) === JSON.stringify(expected);
const dropped = ([key, value]: [string, unknown]) => Object.hasOwn(DROPPED, key) && same(value, DROPPED[key]);
const named = (node: object) => 'enum' in node || 'const' in node;
const plainString = (node: object) => ([key, value]: [string, unknown]) => key === 'type' && value === 'string' && named(node);

function compact(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(compact);
  if (typeof node !== 'object' || node === null) return node;
  const kept = Object.entries(node).filter((entry) => !dropped(entry) && !plainString(node)(entry));
  return Object.fromEntries(kept.map(([key, value]) => [key, compact(value)]));
}

/** The JSON schema of the answer, compact (one line): the reference the prompt carries. */
export function answerReference(tracks: readonly string[] = [], options: AnswerOptions = {}): string {
  return JSON.stringify(compact(z.toJSONSchema(answerSchemaFor(tracks, options), { unrepresentable: 'any', io: 'input', metadata: SHARED })));
}
