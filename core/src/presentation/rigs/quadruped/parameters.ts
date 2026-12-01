import { QUADRUPED_GAITS } from '../../../domain/character/gait/QuadrupedGait.ts';
import { AUTO } from '../../../domain/character/Palette.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { RigDefinition, ValidatedParameters } from '../RigModel.ts';
import type { RigBody } from '../../../domain/character/BodyAnchors.ts';
import { quadrupedStill } from './quadrupedPoses.ts';
import { animalBody } from '../animals/animalBodies.ts';
import { animalColorsOf, CHALK_WIDTH, FEET, VIEW_BOX, type AnimalColors } from '../animals/animalLook.ts';
import { rectangleAround } from '../animals/drawnBounds.ts';
import type { QuadrupedDesign } from './designs/QuadrupedDesign.ts';
import { reachOf } from './quadrupedReach.ts';
import { QUADRUPED_ANIMALS, quadrupedDesign } from './designs/quadrupedDesigns.ts';

const DEFAULT_ANIMAL = QUADRUPED_ANIMALS[0]!;
const COVERS = new Map<QuadrupedDesign, Rectangle>();
// All it draws in any pose and gait moment, with the chalk (worked out once per design).
const coverOf = (design: QuadrupedDesign): Rectangle => COVERS.get(design) ?? COVERS.set(design, rectangleAround(reachOf(design), CHALK_WIDTH)).get(design)!;

// The design's head box (it already holds the head tilted and lifted by every pose and gait, ears and all: the highest
// the animal reaches), plus the chalk.
function stanceOfAnimal(animal: string): StanceData {
  const design = quadrupedDesign(animal);
  const { headBox } = design;
  return { viewBox: VIEW_BOX, feet: FEET, head: headBox, top: headBox.y - CHALK_WIDTH, cover: coverOf(design) };
}

/** Where a touch lands: the head turns at the neck, the whole body crouches or springs. */
function bodyOf(design: QuadrupedDesign): RigBody {
  return animalBody(design, (pose) => {
    const { bodyY, headTilt } = quadrupedStill(pose);
    return { lift: bodyY, tilt: headTilt, pivot: design.joints.neck, head: true };
  });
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
  bodyFor: (parameters) => bodyOf(quadrupedDesign(String(parameters.animal ?? DEFAULT_ANIMAL))),
};

/** The parameters, typed for drawing, plus the id that seeds the chalk line. */
export type QuadrupedLook = Readonly<{ id: string; design: QuadrupedDesign; colors: AnimalColors; chalk: boolean }>;

export function quadrupedLookOf(parameters: ValidatedParameters, id = 'quadruped'): QuadrupedLook {
  const design = quadrupedDesign(String(parameters.animal ?? DEFAULT_ANIMAL));
  return { id, design, colors: animalColorsOf(parameters, design.colors), chalk: parameters.chalk !== false };
}
