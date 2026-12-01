import type { ObjectLabel } from '../stage/ObjectLabel.ts';
import type { BodyAnchor } from '../character/BodyAnchors.ts';
import type { Expression } from '../cast/PoseAndExpression.ts';
import type { Point } from './SceneElements.ts';

/** Data (JSON) of the props, extras and stage changes of a scene; the behavior comes in the later tasks. */
export const ELEMENT_POSITIONS = ['far-left', 'left', 'center', 'right', 'far-right', 'sky-left', 'sky-center', 'sky-right'] as const;
export const PROP_LAYERS = ['behind', 'front'] as const;
export const PROP_MOTIONS = ['sway', 'flutter', 'spin', 'bob', 'open', 'light'] as const;
export const ANIMAL_MOTIONS = ['idle', 'walk', 'hop', 'fly', 'flutter', 'swim'] as const;
export const PATH_KINDS = ['enter-left', 'enter-right', 'exit-left', 'exit-right', 'arc', 'fly-across', 'fall', 'bounce', 'points'] as const;
export const MOVE_EASINGS = ['smooth', 'soft'] as const;
export const LIGHTS = ['on', 'dim', 'off'] as const;
export const WIND_SIDES = ['left', 'right'] as const;
export const CHARACTER_ANCHORS = ['hand', 'head', 'feet'] as const;
export const TOUCH_KINDS = ['tickle', 'poke', 'touch', 'pat'] as const;
export const CONTACT_RESPONSES = ['giggle', 'flinch', 'bob', 'lean-away', 'none'] as const;

export type ElementPosition = (typeof ELEMENT_POSITIONS)[number];
export type PropLayer = (typeof PROP_LAYERS)[number];
export type PropMotion = (typeof PROP_MOTIONS)[number];
export type AnimalMotion = (typeof ANIMAL_MOTIONS)[number];
export type PathKind = (typeof PATH_KINDS)[number];
export type MoveEasing = (typeof MOVE_EASINGS)[number];
/** Named `StageLight` so it does not clash with the luminance class `domain/safety/Light.ts`. */
export type StageLight = (typeof LIGHTS)[number];
export type WindSide = (typeof WIND_SIDES)[number];
export type CharacterAnchor = (typeof CHARACTER_ANCHORS)[number];
export type TouchKind = (typeof TOUCH_KINDS)[number];
export type ContactResponse = (typeof CONTACT_RESPONSES)[number];

/** A named position, or a point as fractions of the frame (x of the width, y of the height), as characters use. */
export type Place = ElementPosition | Point;
/** A character (anchor default "hand") or a prop (one of its anchors). */
export type Attachment = Readonly<{ of: string; anchor?: string }>;
/** A string that is not a position name is an element id. */
export type Target = Place | string;

export type PropInScene = Readonly<{
  prop: string;
  id?: string;
  position?: Place;
  at?: Attachment;
  scale?: number;
  colors?: Readonly<Record<string, string>>;
  motion?: PropMotion;
  layer?: PropLayer;
  open?: boolean;
  /** Its own light (a lamp, a screen), on unless `false`: the room lights going off never switch it off. */
  lit?: boolean;
  /** Short text drawn on it (a number on a stake, a year on a sack); absent: none. */
  label?: ObjectLabel;
}>;

export type ExtraInScene = Readonly<{
  animal: string;
  id?: string;
  position: Place;
  scale?: number;
  direction?: 'left' | 'right';
  motion?: AnimalMotion;
  colors?: Readonly<Record<string, string>>;
}>;

export type ElementChange<T> = Partial<T> & Readonly<{ id: string; remove?: true }>;

export type MoveJson = Readonly<{ who: string; path: PathKind; to?: Target; points?: readonly Point[]; duration?: number; easing?: MoveEasing }>;
export type HoldJson = Readonly<{ character: string; prop: string }>;
export type GiveJson = Readonly<{ from: string; to: string; prop: string }>;
export type ThrowJson = Readonly<{ character: string; prop: string; to?: Target }>;
export type PointJson = Readonly<{ character: string; at: Target }>;
/** `strength` 0 is calm; `from` defaults to "left". */
export type WindJson = Readonly<{ strength: number; from?: WindSide }>;
export type OpenJson = Readonly<{ prop: string; closed?: boolean }>;
/** How the touched one answers while the touch lasts (a face for a character; an animal answers with the body only). */
export type ContactReaction = Readonly<{ expression?: Expression; body?: ContactResponse }>;
/** `by` reaches `target` (a character or an extra) at `at`, with the prop `with` held in its hand, if any. */
export type TouchJson = Readonly<{ by: string; target: string; kind: TouchKind; at?: BodyAnchor; with?: string; reaction?: ContactReaction }>;
/** Two characters in a contact; `pop` plays a pop where a high-five's hands meet (only a high-five has one). */
export type PairJson = Readonly<{ between: readonly [string, string]; pop?: boolean }>;

export type StageChanges = Readonly<{
  props?: readonly ElementChange<PropInScene>[];
  extras?: readonly ElementChange<ExtraInScene>[];
  moves?: readonly MoveJson[];
  hold?: HoldJson;
  give?: GiveJson;
  throw?: ThrowJson;
  point?: PointJson;
  wind?: WindJson;
  lights?: StageLight;
  open?: OpenJson;
  touch?: TouchJson;
  highFive?: PairJson;
  holdHands?: PairJson;
  release?: readonly [string, string];
  hug?: PairJson;
}>;

export const STAGE_CHANGE_FIELDS = [
  'props', 'extras', 'moves', 'hold', 'give', 'throw', 'point', 'wind', 'lights', 'open', 'touch', 'highFive', 'holdHands', 'release', 'hug',
] as const;

export function isPosition(target: Target): target is ElementPosition {
  return typeof target === 'string' && (ELEMENT_POSITIONS as readonly string[]).includes(target);
}
