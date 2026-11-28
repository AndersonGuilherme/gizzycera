import { chosen } from '../../../domain/character/Palette.ts';
import type { GaitStyle } from '../../../domain/character/gait/Gait.ts';
import type { AnimalMotion } from '../../../domain/script/StageElements.ts';
import type { ValidatedParameters } from '../RigModel.ts';

/** The frame every rig shares (Gizzy's): a 520 × 630 view box, the soles at y 590. */
export const VIEW_BOX = { x: -60, y: -30, width: 520, height: 630 } as const;
export const FEET = { x: 200, y: 590 } as const;
/** Width of an animal's chalk outline, in drawing units (a little finer than a person's: the animals are smaller). */
export const CHALK_WIDTH = 5;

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

/** When a gait runs: the video `seconds`, with the animal's own phase and the gentle mode (a plain cycle when left out). */
export type GaitTime = Readonly<{ seconds: number }> & Partial<GaitStyle>;

/** Where an animal is and what it is told: the gait the scene asks for, moving along a path, its feet up in the sky. */
type Told = Readonly<{ gait?: AnimalMotion; moving?: boolean; aloft?: boolean }>;

// The ways of travelling that keep an animal up in the air.
const AIRBORNE: ReadonlySet<AnimalMotion> = new Set(['fly', 'flutter']);

/**
 * The motion an animal shows: the gait the scene asks for (an extra's `motion`), else its own way of travelling while
 * the stage moves it (a cast member walking or flying along a path) or while it stays up in the sky, if it travels
 * through the air (a bird hovers there, a butterfly flutters), else none.
 */
export function motionOf(given: Told, travel: AnimalMotion): AnimalMotion | undefined {
  const travelling = given.moving === true || (given.aloft === true && AIRBORNE.has(travel));
  return given.gait ?? (travelling ? travel : undefined);
}
