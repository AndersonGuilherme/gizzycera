import { z } from 'zod';
import { CAPTION_CASES } from '../../domain/caption/CaptionCase.ts';
import { AUDIENCES } from '../../domain/project/Audience.ts';
import { PACINGS } from '../../domain/shot/Pacing.ts';
import { MOTION_MODES } from '../../domain/camera/MotionMode.ts';
import { CAPTION_STYLES, FORMATS, VOICE_MODELS, VOICE_PROVIDERS } from '../../domain/project/Project.ts';
import { IMAGE_PROVIDERS } from '../../domain/ai/ImageProviderName.ts';
import { IMAGE_STYLES } from '../../domain/scenario/ImageStyle.ts';
import { Language } from '../../domain/values/Language.ts';
import { AspectRatio } from '../../domain/values/AspectRatio.ts';
import { characterIdSchema, nonEmptyText, validatedByDomain } from './refinements.ts';
import { musicChoiceSchema } from './musicChoiceSchema.ts';
import { seriesPathSchema } from './seriesSchema.ts';

export const projectSchema = z
  .object({
    version: z.literal(2),
    title: nonEmptyText,
    format: z.enum(FORMATS),
    language: validatedByDomain((text) => Language.of(text)),
    aspect: validatedByDomain((text) => AspectRatio.of(text)),
    brand: nonEmptyText.optional(),
    captionStyle: z.enum(CAPTION_STYLES).optional(),
    captionCase: z.enum(CAPTION_CASES).optional(),
    lessonFrame: z.boolean().optional(),
    motion: z.enum(MOTION_MODES).optional(),
    audience: z.enum(AUDIENCES).optional(),
    pacing: z.enum(PACINGS).optional(),
    music: musicChoiceSchema.optional(),
    series: seriesPathSchema.optional(),
    cast: z.array(characterIdSchema).min(1),
    voice: z.object({
      provider: z.enum(VOICE_PROVIDERS), model: z.enum(VOICE_MODELS).optional(),
      pace: z.number().min(0.5).max(1.5).optional(), linePause: z.number().min(0).max(3).optional(), emotion: z.boolean().optional(),
    }).strict(),
    // The look of the AI-generated scenarios and the image AI that makes them (both optional).
    style: z.enum(IMAGE_STYLES).optional(),
    imageProvider: z.enum(IMAGE_PROVIDERS).optional(),
  })
  .strict();

export type ProjectJson = z.infer<typeof projectSchema>;
