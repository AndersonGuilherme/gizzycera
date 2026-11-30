import { z } from 'zod';
import { BackgroundPalette } from '../../domain/scenario/BackgroundPalette.ts';
import { BackgroundSource } from '../../domain/scenario/BackgroundSource.ts';
import { ImageCrop } from '../../domain/scenario/ImageCrop.ts';
import { ProjectPath } from '../../domain/values/ProjectPath.ts';
import { colorSchema, domainMessage, nonEmptyText, validatedByDomain } from './refinements.ts';

type BackgroundJson = Readonly<{ vector?: string; colors?: Readonly<Record<string, string>> }>;

// A color key the background does not have would silently do nothing: it is an error naming the valid keys. Without a
// known `vector` the colors go to the background actually drawn (the `room` fallback), so they are checked against it.
export function rejectUnknownColors(background: BackgroundJson, context: z.RefinementCtx): void {
  const { colors } = background;
  if (!colors) return;
  const vector = BackgroundSource.vectorFor(background.vector);
  const valid = BackgroundPalette.keys(vector).join(', ');
  BackgroundPalette.unknownKeys(vector, colors).forEach((key) =>
    context.addIssue({ code: 'custom', path: ['colors', key], message: `cor desconhecida no fundo "${vector}" (use ${valid})` }));
}

// The crop's shape here; its ranges are the domain's (ImageCrop), with its readable message.
const cropSchema = z
  .object({ zoom: z.number(), x: z.number(), y: z.number() })
  .strict()
  .superRefine((crop, context) => {
    const message = domainMessage(() => ImageCrop.of(crop));
    if (message) context.addIssue({ code: 'custom', message });
  });

export const backgroundFields = {
  // Relative to the project folder and inside it: the render serves it from there.
  image: nonEmptyText.pipe(validatedByDomain((text) => ProjectPath.of(text))).optional(),
  vector: nonEmptyText.optional(),
  colors: z.record(z.string(), colorSchema).optional(),
  crop: cropSchema.optional(),
};

/** The background a beat switches to: an image or a vector background (images are generated per scene only). */
export const backgroundSchema = z.object(backgroundFields).strict().superRefine(rejectUnknownColors);

