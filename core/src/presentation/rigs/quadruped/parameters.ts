import { QUADRUPED_GAITS } from '../../../domain/character/gait/QuadrupedGait.ts';
import { AUTO } from '../../../domain/character/Palette.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { RigDefinition, ValidatedParameters } from '../RigModel.ts';
import { animalColorsOf, type AnimalColors } from '../animals/animalLook.ts';
import type { QuadrupedDesign } from './designs/QuadrupedDesign.ts';
import { QUADRUPED_ANIMALS, quadrupedDesign } from './designs/quadrupedDesigns.ts';
import { highestLift } from './quadrupedPoses.ts';

/** The frame every rig shares (Gizzy's): a 520 × 630 view box, the soles at y 590. */
export const VIEW_BOX = { x: -60, y: -30, width: 520, height: 630 } as const;
export const FEET = { x: 200, y: 590 } as const;
/** Width of the chalk outline, in drawing units (a little finer than a person's: the animals are smaller). */
export const CHALK_WIDTH = 5;

const DEFAULT_ANIMAL = QUADRUPED_ANIMALS[0]!;
// How far a tilted head lifts an ear tip (the tilts go up to 14°).
const TILT_ROOM = 10;

// The design's head, and its top lifted by the highest spring (a hop while celebrating) and a tilted ear, plus the chalk.
function stanceOfAnimal(animal: string): StanceData {
  const { headBox } = quadrupedDesign(animal);
  return { viewBox: VIEW_BOX, feet: FEET, head: headBox, top: headBox.y - highestLift() - TILT_ROOM - CHALK_WIDTH };
}

/** The four-legged body plan: one rig, an `animal` design each. No hands: nothing can be held by it. */
export const quadrupedDefinition: RigDefinition = {
  id: 'quadruped',
  name: { 'pt-BR': 'Quatro patas', en: 'Four-legged' },
  parameters: {
    animal: { type: 'option', defaultValue: DEFAULT_ANIMAL, options: [...QUADRUPED_ANIMALS] },
    // `auto` colours are the design's own.
    coat: { type: 'color', defaultValue: AUTO },
    accent: { type: 'color', defaultValue: AUTO },
    eyeColor: { type: 'color', defaultValue: AUTO },
    chalk: { type: 'boolean', defaultValue: true },
  },
  stance: stanceOfAnimal(DEFAULT_ANIMAL),
  stanceFor: (parameters) => stanceOfAnimal(String(parameters.animal ?? DEFAULT_ANIMAL)),
  gaits: QUADRUPED_GAITS,
};

/** The parameters, typed for drawing, plus the id that seeds the chalk line. */
export type QuadrupedLook = Readonly<{ id: string; design: QuadrupedDesign; colors: AnimalColors; chalk: boolean }>;

export function quadrupedLookOf(parameters: ValidatedParameters, id = 'quadruped'): QuadrupedLook {
  const design = quadrupedDesign(String(parameters.animal ?? DEFAULT_ANIMAL));
  return { id, design, colors: animalColorsOf(parameters, design.colors), chalk: parameters.chalk !== false };
}
