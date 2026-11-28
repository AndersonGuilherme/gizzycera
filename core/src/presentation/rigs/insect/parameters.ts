import { POSES } from '../../../domain/cast/PoseAndExpression.ts';
import { FLUTTER_GAITS } from '../../../domain/character/gait/FlutterGait.ts';
import { AUTO } from '../../../domain/character/Palette.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { RigDefinition, ValidatedParameters } from '../RigModel.ts';
import { animalColorsOf, CHALK_WIDTH, FEET, VIEW_BOX, type AnimalColors } from '../animals/animalLook.ts';
import { BUTTERFLY } from './designs/butterfly.ts';
import type { InsectDesign } from './designs/InsectDesign.ts';
import { insectPoseAt } from './insectPoses.ts';
import { drawnPoints } from './insectReach.ts';

const DESIGNS: Readonly<Record<string, InsectDesign>> = { butterfly: BUTTERFLY };
const INSECTS = Object.keys(DESIGNS);
const DEFAULT_INSECT = INSECTS[0]!;

// Over one rest cycle (0.3 Hz) every 1/10 s, and one flutter cycle every 1/30 s: every wing opening and lift it shows.
const MOMENTS = [
  ...Array.from({ length: 34 }, (_empty, index) => ({ motion: undefined, seconds: index / 10 })),
  ...Array.from({ length: 16 }, (_empty, index) => ({ motion: 'flutter' as const, seconds: index / 30 })),
];

const designOf = (animal: string): InsectDesign => DESIGNS[animal] ?? BUTTERFLY;

// The highest the drawing reaches in any pose and moment: the raised wings, the antennae or the head.
function reachOf(design: InsectDesign): number {
  const tops = POSES.flatMap((pose) => MOMENTS.map(({ motion, seconds }) => {
    const points = drawnPoints(design, insectPoseAt(pose, motion, { seconds }));
    return points.reduce((top, { y }) => Math.min(top, y), Infinity);
  }));
  return Math.min(...tops);
}

const REACH = new Map<InsectDesign, number>();
const reach = (design: InsectDesign) => REACH.get(design) ?? REACH.set(design, reachOf(design)).get(design)!;

function stanceOfInsect(animal: string): StanceData {
  const design = designOf(animal);
  return { viewBox: VIEW_BOX, feet: FEET, head: design.headBox, top: reach(design) - CHALK_WIDTH };
}

/** The flying-insect body plan: one rig, an `animal` design each. No hands: nothing can be held by it. */
export const insectDefinition: RigDefinition = {
  id: 'insect',
  name: { 'pt-BR': 'Inseto', en: 'Insect' },
  parameters: {
    animal: { type: 'option', defaultValue: DEFAULT_INSECT, options: [...INSECTS] },
    // `auto` colours are the design's own: `coat` paints the wings, `accent` their spots.
    coat: { type: 'color', defaultValue: AUTO },
    accent: { type: 'color', defaultValue: AUTO },
    eyeColor: { type: 'color', defaultValue: AUTO },
    chalk: { type: 'boolean', defaultValue: true },
  },
  stance: stanceOfInsect(DEFAULT_INSECT),
  stanceFor: (parameters) => stanceOfInsect(String(parameters.animal ?? DEFAULT_INSECT)),
  gaits: FLUTTER_GAITS,
};

/** The parameters, typed for drawing, plus the id that seeds the chalk line. */
export type InsectLook = Readonly<{ id: string; design: InsectDesign; colors: AnimalColors; chalk: boolean }>;

export function insectLookOf(parameters: ValidatedParameters, id = 'insect'): InsectLook {
  const design = designOf(String(parameters.animal ?? DEFAULT_INSECT));
  return { id, design, colors: animalColorsOf(parameters, design.colors), chalk: parameters.chalk !== false };
}
