import { POSES } from '../../../domain/cast/PoseAndExpression.ts';
import { SWIM_GAITS } from '../../../domain/character/gait/SwimGait.ts';
import { AUTO } from '../../../domain/character/Palette.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { RigDefinition, ValidatedParameters } from '../RigModel.ts';
import type { RigBody } from '../../../domain/character/BodyAnchors.ts';
import { swimmerStill } from './swimmerPoses.ts';
import { animalBody } from '../animals/animalBodies.ts';
import { cornersOf, extentOf, rectangleAround, type Extent } from '../animals/drawnBounds.ts';
import { animalColorsOf, CHALK_WIDTH, FEET, VIEW_BOX, type AnimalColors } from '../animals/animalLook.ts';
import { FISH } from './designs/fish.ts';
import type { SwimmerDesign } from './designs/SwimmerDesign.ts';
import { swimmerPoseAt } from './swimmerPoses.ts';
import { drawnPoints } from './swimmerReach.ts';

const DESIGNS: Readonly<Record<string, SwimmerDesign>> = { fish: FISH };
const SWIMMERS = Object.keys(DESIGNS);
const DEFAULT_SWIMMER = SWIMMERS[0]!;

// A little over one swim cycle (at 0.9 Hz), every 1/30 s: enough to meet every fin turn and rise.
const SAMPLES = Array.from({ length: 36 }, (_empty, index) => index / 30);

const designOf = (animal: string): SwimmerDesign => DESIGNS[animal] ?? FISH;

// How far the drawing reaches in any pose and swim moment: a raised side fin, the back fin or the head; the belly fin,
// the tail.
function reachOf(design: SwimmerDesign): Extent {
  return extentOf(POSES.flatMap((pose) => SAMPLES.map((seconds) => drawnPoints(design, swimmerPoseAt(pose, { seconds })))));
}

const REACH = new Map<SwimmerDesign, Extent>();
const reach = (design: SwimmerDesign) => REACH.get(design) ?? REACH.set(design, reachOf(design)).get(design)!;

// It has no ground: its drawing ends at its lowest point, well above its ground point; it covers what it draws there,
// its head box included.
function stanceOfSwimmer(animal: string): StanceData {
  const design = designOf(animal);
  const drawn = reach(design);
  const cover = rectangleAround(extentOf([cornersOf(design.headBox)], drawn), CHALK_WIDTH);
  return { viewBox: VIEW_BOX, feet: FEET, head: design.headBox, top: drawn.top - CHALK_WIDTH, bottom: drawn.bottom + CHALK_WIDTH, cover };
}

/** Where a touch lands: the whole body tilts around its centre and rises or sinks. */
function bodyOf(design: SwimmerDesign): RigBody {
  return animalBody(design, (pose) => {
    const { bodyY, tilt } = swimmerStill(pose);
    return { lift: bodyY, tilt, pivot: design.joints.center, head: false };
  });
}

/** The swimmer body plan: one rig, an `animal` design each. No hands: nothing can be held by it. */
export const swimmerDefinition: RigDefinition = {
  id: 'swimmer',
  name: { 'pt-BR': 'Nadador', en: 'Swimmer' },
  parameters: {
    animal: { type: 'option', defaultValue: DEFAULT_SWIMMER, options: [...SWIMMERS] },
    // `auto` colours are the design's own.
    coat: { type: 'color', defaultValue: AUTO },
    accent: { type: 'color', defaultValue: AUTO },
    eyeColor: { type: 'color', defaultValue: AUTO },
    chalk: { type: 'boolean', defaultValue: true },
  },
  stance: stanceOfSwimmer(DEFAULT_SWIMMER),
  stanceFor: (parameters) => stanceOfSwimmer(String(parameters.animal ?? DEFAULT_SWIMMER)),
  gaits: SWIM_GAITS,
  bodyFor: (parameters) => bodyOf(designOf(String(parameters.animal ?? DEFAULT_SWIMMER))),
};

/** The parameters, typed for drawing, plus the id that seeds the chalk line. */
export type SwimmerLook = Readonly<{ id: string; design: SwimmerDesign; colors: AnimalColors; chalk: boolean }>;

export function swimmerLookOf(parameters: ValidatedParameters, id = 'swimmer'): SwimmerLook {
  const design = designOf(String(parameters.animal ?? DEFAULT_SWIMMER));
  return { id, design, colors: animalColorsOf(parameters, design.colors), chalk: parameters.chalk !== false };
}
