import { z } from 'zod';
import {
  ANIMAL_MOTIONS, ELEMENT_POSITIONS, LIGHTS, MOVE_EASINGS, PATH_KINDS, PROP_LAYERS, PROP_MOTIONS, WIND_SIDES,
} from '../../domain/script/StageElements.ts';
import { highFiveSchema, pairSchema, releaseSchema, touchSchema } from './contactSchemas.ts';
import { pointSchema } from './sceneElementSchemas.ts';
import { characterIdSchema, nonEmptyText } from './refinements.ts';
import { labelSchema } from './labelSchema.ts';

export const placeSchema = z.union([z.enum(ELEMENT_POSITIONS), pointSchema]);
// A string that is not a position name is an element id.
export const targetSchema = z.union([z.enum(ELEMENT_POSITIONS), characterIdSchema]);
const scale = z.number().positive().max(3);
// A slot colour of a library item: #rrggbb only (the drawings and the darker/lighter shades work on six digits).
const colors = z.record(z.string(), z.string().regex(/^#[0-9a-fA-F]{6}$/, 'cor inválida (use #rrggbb)'));

const attachmentSchema = z.object({ of: characterIdSchema, anchor: nonEmptyText.optional() }).strict();

const propFields = {
  prop: characterIdSchema,
  id: characterIdSchema.optional(),
  position: placeSchema.optional(),
  at: attachmentSchema.optional(),
  scale: scale.optional(),
  colors: colors.optional(),
  motion: z.enum(PROP_MOTIONS).optional(),
  layer: z.enum(PROP_LAYERS).optional(),
  open: z.boolean().optional(),
  lit: z.boolean().optional(),
  label: labelSchema.optional(),
};

const extraFields = {
  animal: characterIdSchema,
  id: characterIdSchema.optional(),
  position: placeSchema,
  scale: scale.optional(),
  direction: z.enum(['left', 'right']).optional(),
  motion: z.enum(ANIMAL_MOTIONS).optional(),
  colors: colors.optional(),
};

const ONE_OF_THE_TWO = 'use "position" ou "at" (um dos dois)';

/** A prop of a scene sits at a position or hangs on something: exactly one of the two. */
export const propInSceneSchema = z
  .object(propFields)
  .strict()
  .superRefine((prop, context) => {
    if ((prop.position === undefined) !== (prop.at === undefined)) return;
    context.addIssue({ code: 'custom', message: ONE_OF_THE_TWO });
  });

export const extraInSceneSchema = z.object(extraFields).strict();

// What a beat or a line changes in an element already on stage: every field optional but `id`. Whether it may omit both
// "position" and "at" depends on the element being new, which the check judges.
const changeKeys = { id: characterIdSchema, remove: z.literal(true).optional() };
export const propChangeSchema = z.object({ ...z.object(propFields).partial().shape, ...changeKeys }).strict();
export const extraChangeSchema = z.object({ ...z.object(extraFields).partial().shape, ...changeKeys }).strict();

export const windSchema = z.object({ strength: z.number().min(0).max(1), from: z.enum(WIND_SIDES).optional() }).strict();
export const lightsSchema = z.enum(LIGHTS);

type MoveRuleInput = Readonly<{ path: string; to?: unknown; points?: readonly unknown[] }>;

function movePathProblem(move: MoveRuleInput): string | undefined {
  if (move.path === 'points') return (move.points?.length ?? 0) < 2 ? 'o trajeto "points" precisa de "points" (2 ou mais)' : undefined;
  return move.points ? '"points" só vale com path "points"' : undefined;
}

// An arc and a bounce end somewhere: without "to" the engine could not plan them.
function moveTargetProblem(move: MoveRuleInput): string | undefined {
  const needsTarget = move.path === 'arc' || move.path === 'bounce';
  return needsTarget && move.to === undefined ? `o trajeto "${move.path}" precisa de "to"` : undefined;
}

export const moveSchema = z
  .object({
    who: characterIdSchema,
    path: z.enum(PATH_KINDS),
    to: targetSchema.optional(),
    points: z.array(pointSchema).optional(),
    duration: z.number().positive().optional(),
    easing: z.enum(MOVE_EASINGS).optional(),
  })
  .strict()
  .superRefine((move, context) => {
    [movePathProblem(move), moveTargetProblem(move)].forEach((message) => {
      if (message) context.addIssue({ code: 'custom', message });
    });
  });

/** The stage fields a line and a beat share (spread into both schemas). */
export const stageChangeShape = {
  props: z.array(propChangeSchema).optional(),
  extras: z.array(extraChangeSchema).optional(),
  moves: z.array(moveSchema).optional(),
  hold: z.object({ character: characterIdSchema, prop: characterIdSchema }).strict().optional(),
  give: z.object({ from: characterIdSchema, to: characterIdSchema, prop: characterIdSchema }).strict().optional(),
  throw: z.object({ character: characterIdSchema, prop: characterIdSchema, to: targetSchema.optional() }).strict().optional(),
  point: z.object({ character: characterIdSchema, at: targetSchema }).strict().optional(),
  wind: windSchema.optional(),
  lights: lightsSchema.optional(),
  open: z.object({ prop: characterIdSchema, closed: z.boolean().optional() }).strict().optional(),
  touch: touchSchema.optional(),
  highFive: highFiveSchema.optional(),
  holdHands: pairSchema.optional(),
  release: releaseSchema.optional(),
  hug: pairSchema.optional(),
};
