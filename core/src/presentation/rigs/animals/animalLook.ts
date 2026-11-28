import { chosen } from '../../../domain/character/Palette.ts';
import type { ValidatedParameters } from '../RigModel.ts';

/**
 * Where an animal's face goes on its head, in the rig's drawing units: (`x`, `y`) is the point between the eyes,
 * `scale` turns face units (head radius 100) into drawing units, `eyeSpacing` is each eye's distance from `x`, and
 * `side` is the way the face looks in the drawing (the gaze toward "the other" goes that way).
 */
export type FaceSpot = Readonly<{ x: number; y: number; scale: number; eyeSpacing: number; side: -1 | 1 }>;

/** The colours a library animal can be given: its coat, its markings and its eyes. */
export type AnimalColors = Readonly<{ coat: string; accent: string; eyeColor: string }>;

/** The colour parameters the character file or the scene chose, with the design's own colour for each one left `auto`. */
export function animalColorsOf(parameters: ValidatedParameters, own: AnimalColors): AnimalColors {
  const pick = (name: keyof AnimalColors) => chosen(String(parameters[name] ?? 'auto'), own[name]);
  return { coat: pick('coat'), accent: pick('accent'), eyeColor: pick('eyeColor') };
}
