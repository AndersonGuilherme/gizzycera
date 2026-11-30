import { POSES } from '../../../domain/cast/PoseAndExpression.ts';
import { FLUTTER_GAITS } from '../../../domain/character/gait/FlutterGait.ts';
import { AUTO } from '../../../domain/character/Palette.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { RigDefinition, ValidatedParameters } from '../RigModel.ts';
import type { RigBody } from '../../../domain/character/BodyAnchors.ts';
import { insectStill } from './insectPoses.ts';
import { animalBody } from '../animals/animalBodies.ts';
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

type Reach = Readonly<{ top: number; bottom: number }>;

// The highest and lowest the drawing reaches in any pose and moment: the raised wings, the antennae, the hind wings.
function reachOf(design: InsectDesign): Reach {
  return POSES.flatMap((pose) => MOMENTS.map(({ motion, seconds }) => drawnPoints(design, insectPoseAt(pose, motion, { seconds }))))
    .reduce((sofar, points) => points.reduce(({ top, bottom }, { y }) => ({ top: Math.min(top, y), bottom: Math.max(bottom, y) }), sofar), { top: Infinity, bottom: -Infinity });
}

const REACH = new Map<InsectDesign, Reach>();
const reach = (design: InsectDesign) => REACH.get(design) ?? REACH.set(design, reachOf(design)).get(design)!;
const chalkWidthOf = (design: InsectDesign) => CHALK_WIDTH * design.lineScale;

// It hovers: its drawing ends at its lowest point, well above its ground point.
function stanceOfInsect(animal: string): StanceData {
  const design = designOf(animal);
  const { top, bottom } = reach(design);
  return { viewBox: VIEW_BOX, feet: FEET, head: design.headBox, top: top - chalkWidthOf(design), bottom: bottom + chalkWidthOf(design) };
}

/** Where a touch lands: the whole body tilts around its centre and rises or sinks. */
function bodyOf(design: InsectDesign): RigBody {
  return animalBody(design, (pose) => {
    const { bodyY, tilt } = insectStill(pose);
    return { lift: bodyY, tilt, pivot: design.joints.center, head: false };
  });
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
  bodyFor: (parameters) => bodyOf(designOf(String(parameters.animal ?? DEFAULT_INSECT))),
};

/** The parameters, typed for drawing, plus the id that seeds the chalk line and that line's width. */
export type InsectLook = Readonly<{ id: string; design: InsectDesign; colors: AnimalColors; chalk: boolean; chalkWidth: number }>;

export function insectLookOf(parameters: ValidatedParameters, id = 'insect'): InsectLook {
  const design = designOf(String(parameters.animal ?? DEFAULT_INSECT));
  return { id, design, colors: animalColorsOf(parameters, design.colors), chalk: parameters.chalk !== false, chalkWidth: chalkWidthOf(design) };
}
