import type { ObjectLabel } from './ObjectLabel.ts';
import type { MotionMode } from '../camera/MotionMode.ts';
import type { ArmSide, BodyAnchor } from '../character/BodyAnchors.ts';
import type { Spot } from '../scenario/Placement.ts';
import type { Point } from '../script/SceneElements.ts';
import type { AnimalMotion, CharacterAnchor, MoveEasing, PropLayer, PropMotion } from '../script/StageElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { ArmOverride } from '../character/ArmOverride.ts';
import type { FigureBody } from './contactReach.ts';
import type { BodyResponse } from './contactResponses.ts';
import type { AnimalFacts, ElementLookup } from './ElementFacts.ts';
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
/**
 * `bodyOf`: a character's body in a posture, on its base spot (none: not drawn, or no body); `animalBodyOf`: an animal's
 * body on the spot it is drawn on. Without them nothing on stage reaches anybody.
 */
export type StageContext = Readonly<{
  aspect: AspectRatio; motion: MotionMode; facts: ElementLookup; anchorOf: AnchorResolver;
  bodyOf?: (character: string, posture: Posture) => FigureBody | undefined;
  animalBodyOf?: (animal: AnimalFacts, spot: Spot) => FigureBody | undefined;
}>;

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
  /** Degrees it turns clockwise around its grip, held in a touch toward what it touches (absent: upright). */
  tilt?: number;
  /** Short text drawn on it; absent: none. */
  label?: ObjectLabel;
}>;
export type PlacedExtra = Readonly<{ id: string; animal: string; spot: Spot; motion?: AnimalMotion; colors: Readonly<Record<string, string>>; moving: boolean }>;
/** A character whose feet are not where the base scene puts them (moving, moved or gone off screen). */
export type CharacterShift = Readonly<{ character: string; feet: Point; moving: boolean }>;
/** `side` 1 points toward the right of the screen. */
export type Pointing = Readonly<{ character: string; side: -1 | 1 }>;
/**
 * A character that touches `target` in the run: its body is drawn right behind the target's, and its reaching `arm`, with
 * what it holds in that hand now (`hand`, prop ids), right over it.
 */
export type FrontArm = Readonly<{ character: string; arm: ArmSide; target: string; hand: readonly string[] }>;
/** Two who hug in the run: `back` is drawn right behind `front`, whatever their feet (only its hands come around). */
export type HugFront = Readonly<{ front: string; back: string }>;
/**
 * A character whose arms the stage takes off its pose this frame (a touch): the overrides (targets in px from its feet,
 * `follow` the character whose body motion the target moves with), the side it turns to, and a head tilt to add.
 */
export type CharacterReach = Readonly<{ character: string; arms: readonly ArmOverride[]; side?: -1 | 1; headTilt?: number }>;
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
  reaches: readonly CharacterReach[];
  /**
   * The characters that touch someone in the run, for the whole run (no layer flips mid-run): each body is drawn right
   * behind its target's, whatever their feet (its hair never lies on the target's face), and its reaching `arm`, with
   * what that hand holds, right over the target (not over anyone else).
   */
  fronts: readonly FrontArm[];
  /** The run's hugs, for the whole run: each back one drawn right behind its front one, the front one's arms over it. */
  front: readonly HugFront[];
  /** How each touched one reacts now (its face, its giggle or lean away), while the touch lasts and as it eases off. */
  responses: readonly BodyResponse[];
  /** The run frames a pop plays at, for the whole run: each high-five's hands meeting, when it asks for one. */
  pops: readonly number[];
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
