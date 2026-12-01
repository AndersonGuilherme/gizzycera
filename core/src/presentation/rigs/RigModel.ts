import type { FC } from 'react';
import type { ParameterDefinitions } from '../../application/ports/RigCatalog.ts';
import type { Pose } from '../../domain/cast/PoseAndExpression.ts';
import type { ParameterValue } from '../../domain/cast/Character.ts';
import type { ArmSide, RigBody } from '../../domain/character/BodyAnchors.ts';
import type { CharacterState } from '../../domain/character/CharacterState.ts';
import type { StanceData } from '../../domain/scenario/Stance.ts';
import type { Point } from '../../domain/script/SceneElements.ts';
import type { AnimalMotion } from '../../domain/script/StageElements.ts';

/** Parameters already validated against the rig definition, with defaults applied. */
export type ValidatedParameters = Readonly<Record<string, ParameterValue>>;

/**
 * `height` in pixels of the whole character; `side` 1 turns the face to the right of the screen, -1 to the left;
 * `id` (the character's) keeps hand-drawn details, like the chalk line, different from one character to another.
 * `moving` is true while the stage moves it along a path, and `gait` is how an animal goes; `aloft` is true while its
 * feet are up in the sky and `gentle` in the project's gentle motion (the animal rigs read these; the human rigs ignore
 * them). `split` draws only part of the figure (`RigSplit`).
 */
export type RigProps = Readonly<{
  state: CharacterState; parameters: ValidatedParameters; height: number; side: -1 | 1; id?: string; moving?: boolean; gait?: AnimalMotion;
  aloft?: boolean; gentle?: boolean; split?: RigSplit;
}>;

/**
 * One part of a character drawn as its own layer, so another body can come between them, each where the whole figure
 * would draw it: the `body` without that `arm`, or the `arm` alone (an arm reaching over someone the rest of the body
 * stands behind); or what the rig draws `behind` its head (hair falling at the back, a ponytail), or all the rest
 * (`ahead`: a hug's front one, whose ponytail goes behind the one it hugs). Absent: the whole figure. The people rigs
 * honour it; others draw whole.
 */
export type RigSplit = Readonly<{ arm: ArmSide; part: 'body' | 'arm' }> | Readonly<{ part: 'behind' | 'ahead' }>;

/** The arm a split draws apart (none: a split by depth, or no split). */
export const splitArm = (split: RigSplit | undefined): ArmSide | undefined => (split !== undefined && 'arm' in split ? split.arm : undefined);

/**
 * Whether a split draws the figure's shadow: the whole figure and its body do, an arm alone or what is behind the head do
 * not; `crayon`: in a crayon drawing the stage draws the shadow (in crayon) under the figure instead.
 */
export const drawsShadow = (split: RigSplit | undefined, crayon = false): boolean => !crayon && split?.part !== 'arm' && split?.part !== 'behind';

/**
 * How a rig moves its whole drawn body in a frame, in rig units facing right: lifted by `y`, turned `rotation` degrees and
 * scaled around `pivot`. `lean` turns the body on top, as its anchors already do; the arms (drawn inside it) turn with it.
 */
export type BodyMotion = Readonly<{ pivot: Point; y: number; rotation: number; scale: number; lean: number }>;

/** What Node (CLI, cast validation) needs to know about a rig, without React; `stance` puts its soles on the scene floor. */
export type RigDefinition = Readonly<{
  id: string;
  name: Readonly<{ 'pt-BR': string; en: string }>;
  parameters: ParameterDefinitions;
  stance: StanceData;
  /**
   * The stance of a character with these parameters: how high it reaches (a tall hat, a floating ghost, a hopping
   * animal) and where its head is (each animal design has its own); absent: `stance` for everyone.
   */
  stanceFor?: (parameters: ValidatedParameters) => StanceData;
  /** How often each of an animal rig's motions cycles; absent for the people rigs. */
  gaits?: Readonly<Partial<Record<AnimalMotion, Readonly<{ hertz: number }>>>>;
  /** Where the hand on the facing side is in this pose (rig units, facing right), where a held prop's grip goes; absent: no hands. */
  hand?: (pose: Pose) => Point;
  /** The body of a character with these parameters: its anchors, its arm chains and its width; absent: nothing to touch. */
  bodyFor?: (parameters: ValidatedParameters) => RigBody;
  /** How the rig moves its body in this state (breathing, a float, a lean): a reaching hand makes up for it; absent: as the state's offset. */
  bodyMotion?: (state: CharacterState, parameters: ValidatedParameters) => BodyMotion;
  /** How high a character with these parameters floats at rest (rig units, negative: up); absent: it stands. */
  floatFor?: (parameters: ValidatedParameters) => number;
}>;

/** The full rig, with the component that draws it (only in the Remotion bundle). */
export interface RigModel extends RigDefinition {
  readonly Component: FC<RigProps>;
}
