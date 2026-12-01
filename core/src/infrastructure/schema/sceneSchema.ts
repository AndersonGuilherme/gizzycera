import { z } from 'zod';
import { IMAGE_STYLES } from '../../domain/scenario/ImageStyle.ts';
import { backgroundFields, rejectUnknownColors } from './backgroundSchema.ts';
import { DIRECTIONS, NAMED_POSITIONS, type Scene } from '../../domain/script/Scene.ts';
import { lessonSceneSchemas } from './lessonSceneSchemas.ts';
import { seriesSceneSchemas } from './seriesSceneSchemas.ts';
import {
  cameraSchema,
  effectSchema,
  pointSchema,
  bigTextSchema,
  hudSchema,
} from './sceneElementSchemas.ts';
import { screenSchema } from './screenSchema.ts';
import { crowdSchema } from './crowdSchema.ts';
import { extraInSceneSchema, lightsSchema, propInSceneSchema, windSchema } from './stageSchemas.ts';
import { characterIdSchema, nonEmptyText } from './refinements.ts';
import { badgeSchema } from './labelSchema.ts';

export { backgroundSchema } from './backgroundSchema.ts';

const characterInSceneSchema = z
  .object({
    character: characterIdSchema,
    position: z.union([z.enum(NAMED_POSITIONS), pointSchema]),
    scale: z.number().positive().optional(),
    direction: z.enum(DIRECTIONS).optional(),
    badge: badgeSchema.optional(),
  })
  .strict();

// `gizzy images` makes the image from the prompt; `style` overrides the project's `style` for this scene.
const generateSchema = z.object({ prompt: nonEmptyText, style: z.enum(IMAGE_STYLES).optional() }).strict();

const sceneBackgroundSchema = z
  .object({ ...backgroundFields, generate: generateSchema.optional() })
  .strict()
  .superRefine(rejectUnknownColors);

const scenarioSchema = z
  .object({
    type: z.literal('scenario'),
    background: sceneBackgroundSchema,
    characters: z.array(characterInSceneSchema),
    camera: cameraSchema.optional(),
    effects: z.array(effectSchema).optional(),
    hud: hudSchema.optional(),
    highlight: bigTextSchema.optional(),
    props: z.array(propInSceneSchema).optional(),
    extras: z.array(extraInSceneSchema).optional(),
    lights: lightsSchema.optional(),
    wind: windSchema.optional(),
    screen: screenSchema.optional(),
    crowd: crowdSchema.optional(),
  })
  .strict();

export const sceneSchema: z.ZodType<Scene, unknown> = z.discriminatedUnion('type', [
  scenarioSchema,
  ...lessonSceneSchemas,
  ...seriesSceneSchemas,
]);
