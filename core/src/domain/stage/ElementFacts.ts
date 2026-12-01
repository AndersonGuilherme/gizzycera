import type { ParameterValue } from '../cast/Character.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { Point } from '../script/SceneElements.ts';
import type { AnimalMotion, PropLayer, PropMotion } from '../script/StageElements.ts';

/** The shelves of the prop library (a folder each under `core/library/props/`); `inserts` holds drawings made for a full-frame insert. */
export const PROP_GROUPS = ['home', 'school-office', 'toys', 'food', 'nature', 'transport', 'eras', 'inserts'] as const;
/** The animal body plans (a rig each). */
export const BODY_PLANS = ['quadruped', 'bird', 'swimmer', 'insect'] as const;
/** The anchor where a hand holds a prop. */
export const GRIP = 'grip';
/**
 * The anchor a held prop touches with (a flower's head, a feather's end): its end effector in a touch. The touching prop
 * may cover the touched one's nose and mouth (it is the gesture); the eyes, and the faces otherwise, stay clear (W2).
 */
export const TIP = 'tip';
/** The props a touch is made with; each one drawn has a `tip`. */
export const TOUCH_PROPS = ['flower', 'feather', 'stick', 'brush', 'wand', 'spoon'] as const;

export type PropGroup = (typeof PROP_GROUPS)[number];
export type BodyPlan = (typeof BODY_PLANS)[number];

export type Names = Readonly<{ 'pt-BR': string; en: string }>;
export type Tags = Readonly<{ 'pt-BR': readonly string[]; en: readonly string[] }>;
/** How a motion moves a prop: which parts (none: the whole item), how far it turns (degrees) and how much it squeezes. */
export type MotionSpec = Readonly<{ parts?: readonly string[]; angle?: number; squeeze?: number }>;

/** What the engine knows about a library prop, in the units of its drawing (its view box). */
export type PropFacts = Readonly<{
  id: string;
  names: Names;
  group: PropGroup;
  tags: Tags;
  /** Default height, in multiples of a drawn person's height. */
  size: number;
  viewBox: Rectangle;
  /** The point that stands on the floor (or the place it is put). */
  ground: Point;
  /** The point the whole item turns around (sway, lean); the ground point when absent. */
  pivot?: Point;
  /** The part of the drawing that can hide a face (an umbrella's canopy); the whole view box when absent. */
  cover?: Rectangle;
  anchors: Readonly<Record<string, Point>>;
  /** The default colour of each slot. */
  colors: Readonly<Record<string, string>>;
  motions: Readonly<Partial<Record<PropMotion, MotionSpec>>>;
  /** The motion the wind gives it, if any. */
  wind?: PropMotion;
  /** The motion it makes while it travels along a path, if any. */
  travel?: PropMotion;
  layer: PropLayer;
}>;

/** What the engine knows about a library animal (drawn by a body-plan rig). */
export type AnimalFacts = Readonly<{
  id: string;
  names: Names;
  group: BodyPlan;
  tags: Tags;
  rig: string;
  parameters: Readonly<Record<string, ParameterValue>>;
  motions: readonly AnimalMotion[];
  travel: AnimalMotion;
  colors: readonly string[];
}>;

/** Finds the facts of a library item by id. */
export type ElementLookup = Readonly<{ prop(id: string): PropFacts | undefined; animal(id: string): AnimalFacts | undefined }>;
