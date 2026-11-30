import type { MotionMode } from '../camera/MotionMode.ts';
import type { BodyAnchor } from '../character/BodyAnchors.ts';
import type { Spot } from '../scenario/Placement.ts';
import type { Point } from '../script/SceneElements.ts';
import type { AnimalMotion, CharacterAnchor, MoveEasing, PropLayer, PropMotion } from '../script/StageElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { ElementLookup } from './ElementFacts.ts';
import type { MovePath } from './MovePath.ts';
import type { MoveKind } from './MoveTiming.ts';
import type { Posture } from './Postures.ts';
import type { WindNow } from './WindSway.ts';

export { POINT_SECONDS } from './Postures.ts';

/**
 * Where a character's anchor is, in video px, when it stands on its spot in the track's base scene in `posture` (a hand
 * moves with the pose, and turns with the side a pointing character faces); `undefined` when the character is not drawn.
 */
export type AnchorResolver = (character: string, anchor: CharacterAnchor, posture: Posture) => Point | undefined;
/** An `AnchorResolver` that also finds the body anchors (a nose, a shoulder, either hand) another character's hand reaches. */
export type BodyAnchorResolver = (character: string, anchor: CharacterAnchor | BodyAnchor, posture: Posture) => Point | undefined;
export type StageContext = Readonly<{ aspect: AspectRatio; motion: MotionMode; facts: ElementLookup; anchorOf: AnchorResolver }>;

/** A prop on the frame: `ground` and `height` in video px, `open` from 0 (closed) to 1, `lit` from 0 (off) to 1. */
export type PlacedProp = Readonly<{
  id: string;
  prop: string;
  ground: Point;
  height: number;
  layer: PropLayer;
  heldBy?: string;
  colors: Readonly<Record<string, string>>;
  motion?: PropMotion;
  open: number;
  lit: number;
  moving: boolean;
  /** Seconds since its current move started (0 when it is still): a spin while it travels turns by this. */
  travelSeconds: number;
}>;
export type PlacedExtra = Readonly<{ id: string; animal: string; spot: Spot; motion?: AnimalMotion; colors: Readonly<Record<string, string>>; moving: boolean }>;
/** A character whose feet are not where the base scene puts them (moving, moved or gone off screen). */
export type CharacterShift = Readonly<{ character: string; feet: Point; moving: boolean }>;
/** `side` 1 points toward the right of the screen. */
export type Pointing = Readonly<{ character: string; side: -1 | 1 }>;
/**
 * The wind for the props' motions: its ramped `strength` now (0..1, free of the motion mode) and the `seconds` of full
 * wind blown since the run started (`WindSway.blownSeconds` summed over the wind's changes).
 */
export type Blowing = Readonly<{ strength: number; seconds: number }>;
/** Everything the stage adds to one frame; `wind.strength` already carries the gentle share. */
export type StageView = Readonly<{
  props: readonly PlacedProp[];
  extras: readonly PlacedExtra[];
  shifts: readonly CharacterShift[];
  pointing: readonly Pointing[];
  wind: WindNow;
  blowing: Blowing;
  darkness: number;
}>;

/**
 * One move as it runs: `start` and `frames` in run frames, `asked` and `minimum` in seconds, `distance` in frame widths.
 * `minimum` is for the project's motion mode.
 */
export type PlannedMove = Readonly<{
  who: string;
  start: number;
  frames: number;
  asked?: number;
  minimum: number;
  kind: MoveKind;
  easing: MoveEasing;
  distance: number;
  path: MovePath;
}>;
