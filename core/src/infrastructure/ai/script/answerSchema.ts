import { z } from 'zod';
import { CAPTION_STYLES } from '../../../domain/project/Project.ts';
import { MOTION_MODES } from '../../../domain/camera/MotionMode.ts';
import { characterSchema } from '../../schema/characterSchema.ts';
import { characterIdSchema, nonEmptyText } from '../../schema/refinements.ts';
import { cameraSchema, pointSchema } from '../../schema/sceneElementSchemas.ts';
import { backgroundSchema } from '../../schema/sceneSchema.ts';
import { scriptSchema } from '../../schema/scriptSchema.ts';
import { extraChangeSchema, moveSchema, placeSchema, propChangeSchema, targetSchema, windSchema } from '../../schema/stageSchemas.ts';

/**
 * The answer the text AI gives, built from the real schemas: the project fields the AI chooses, the cast (a preset id
 * or a whole character) and the script. Only its JSON schema is sent; the answer itself is validated by loading it.
 */
export const answerSchema = z
  .object({
    project: z.object({ title: nonEmptyText, captionStyle: z.enum(CAPTION_STYLES).optional(), motion: z.enum(MOTION_MODES).optional() }).strict(),
    cast: z.array(z.union([characterIdSchema, characterSchema])).min(1),
    script: scriptSchema,
  })
  .strict();

// The parts a line, a scene and a beat share are written once, under "$defs", and referred to by name.
const SHARED = z.registry<{ id: string }>();
const SHARED_PARTS: ReadonlyArray<[z.ZodType, string]> = [
  [pointSchema, 'point'], [placeSchema, 'place'], [targetSchema, 'target'], [cameraSchema, 'camera'], [backgroundSchema, 'background'],
  [propChangeSchema, 'propChange'], [extraChangeSchema, 'extraChange'], [moveSchema, 'move'], [windSchema, 'wind'],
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
export function answerReference(): string {
  return JSON.stringify(compact(z.toJSONSchema(answerSchema, { unrepresentable: 'any', io: 'input', metadata: SHARED })));
}
