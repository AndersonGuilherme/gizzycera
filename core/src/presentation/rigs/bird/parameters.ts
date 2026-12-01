import { POSES } from '../../../domain/cast/PoseAndExpression.ts';
import { BIRD_GAITS } from '../../../domain/character/gait/BirdGait.ts';
import { AUTO } from '../../../domain/character/Palette.ts';
import { Silhouette } from '../../../domain/drawing/Silhouette.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { RigDefinition, ValidatedParameters } from '../RigModel.ts';
import type { RigBody } from '../../../domain/character/BodyAnchors.ts';
import { birdStill } from './birdPoses.ts';
import { animalBody } from '../animals/animalBodies.ts';
import { animalColorsOf, CHALK_WIDTH, FEET, VIEW_BOX, type AnimalColors } from '../animals/animalLook.ts';
import { birdPoseAt, isFlying, wingsOf } from './birdPoses.ts';
import { rectangleAround } from '../animals/drawnBounds.ts';
import { FAR_WING, reachOf as drawnReach } from './birdReach.ts';
import type { BirdDesign } from './designs/BirdDesign.ts';
import { BIRD } from './designs/bird.ts';

const DESIGNS: Readonly<Record<string, BirdDesign>> = { bird: BIRD };
const BIRDS = Object.keys(DESIGNS);
const DEFAULT_BIRD = BIRDS[0]!;

export { FAR_WING } from './birdReach.ts';
// One second of each gait, every 1/30 s: enough to meet every wing turn and lift a bird can show.
const SAMPLES = Array.from({ length: 30 }, (_empty, index) => index / 30);
const MOTIONS = [undefined, 'hop', 'fly'] as const;

const designOf = (animal: string): BirdDesign => DESIGNS[animal] ?? BIRD;

type WingPlace = Readonly<{ turn: number; scale: number; rise?: number }>;

// The highest point of a wing turned `turn` degrees around its shoulder, `scale` times its folded size, `rise` higher.
function wingTop(design: BirdDesign, { turn, scale, rise = 0 }: WingPlace): number {
  const radians = (turn * Math.PI) / 180;
  const ys = Silhouette.parse(design.wing).points(4).map(({ x, y }) => scale * (x * Math.sin(radians) + y * Math.cos(radians)));
  return design.joints.shoulder.y + rise + Math.min(...ys);
}

// The highest the drawing reaches in any pose and gait: the raised wings (near and far) with the body's lift, or the
// crest (the head box already holds the head tilted and lifted).
function reachOf(design: BirdDesign): number {
  const heights = POSES.flatMap((pose) => MOTIONS.flatMap((motion) => SAMPLES.map((seconds) => {
    const { wing, bodyY } = birdPoseAt(pose, motion, { seconds });
    const { near, far, scale } = wingsOf(wing, isFlying(motion));
    return Math.min(wingTop(design, { turn: near, scale }), wingTop(design, { turn: far, scale, rise: FAR_WING.y })) + bodyY;
  })));
  return Math.min(design.headBox.y, ...heights);
}

const REACH = new Map<BirdDesign, number>();
const reach = (design: BirdDesign) => REACH.get(design) ?? REACH.set(design, reachOf(design)).get(design)!;

const COVERS = new Map<BirdDesign, Rectangle>();
// All it draws in any pose and gait moment, with the chalk (worked out once per design).
const coverOf = (design: BirdDesign): Rectangle => COVERS.get(design) ?? COVERS.set(design, rectangleAround(drawnReach(design), CHALK_WIDTH)).get(design)!;

function stanceOfBird(animal: string): StanceData {
  const design = designOf(animal);
  return { viewBox: VIEW_BOX, feet: FEET, head: design.headBox, top: reach(design) - CHALK_WIDTH, cover: coverOf(design) };
}

/** Where a touch lands: the head turns at the neck, the whole body crouches or springs. */
function bodyOf(design: BirdDesign): RigBody {
  return animalBody(design, (pose) => {
    const { bodyY, headTilt } = birdStill(pose);
    return { lift: bodyY, tilt: headTilt, pivot: design.joints.neck, head: true };
  });
}

/** The bird body plan: one rig, an `animal` design each. No hands: nothing can be held by it. */
export const birdDefinition: RigDefinition = {
  id: 'bird',
  name: { 'pt-BR': 'Ave', en: 'Bird' },
  parameters: {
    animal: { type: 'option', defaultValue: DEFAULT_BIRD, options: [...BIRDS] },
    // `auto` colours are the design's own.
    coat: { type: 'color', defaultValue: AUTO },
    accent: { type: 'color', defaultValue: AUTO },
    eyeColor: { type: 'color', defaultValue: AUTO },
    chalk: { type: 'boolean', defaultValue: true },
  },
  stance: stanceOfBird(DEFAULT_BIRD),
  stanceFor: (parameters) => stanceOfBird(String(parameters.animal ?? DEFAULT_BIRD)),
  gaits: BIRD_GAITS,
  bodyFor: (parameters) => bodyOf(designOf(String(parameters.animal ?? DEFAULT_BIRD))),
};

/** The parameters, typed for drawing, plus the id that seeds the chalk line. */
export type BirdLook = Readonly<{ id: string; design: BirdDesign; colors: AnimalColors; chalk: boolean }>;

export function birdLookOf(parameters: ValidatedParameters, id = 'bird'): BirdLook {
  const design = designOf(String(parameters.animal ?? DEFAULT_BIRD));
  return { id, design, colors: animalColorsOf(parameters, design.colors), chalk: parameters.chalk !== false };
}
