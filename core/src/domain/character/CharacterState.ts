import type { Expression, Pose } from '../cast/PoseAndExpression.ts';
import type { Viseme } from '../speech/Visemes.ts';
import type { Gaze } from '../script/Line.ts';
import type { ArmOverride } from './ArmOverride.ts';
import type { BodyOffset } from './Body.ts';

/** What the stage lays over a character's own state for a frame: arm overrides, a reaction's face, body and head tilt. */
export type StageOverlay = Readonly<{ arms?: readonly ArmOverride[]; expression?: Expression; body?: BodyOffset; headTilt?: number }>;

export type StateData = Readonly<{
  pose: Pose;
  expression: Expression;
  look: Gaze;
  speaking: boolean;
  viseme: Viseme;
  opening: number; // speech volume, from 0 to 1
  blink: number; // eye closure, from 0 to 1
  body: BodyOffset;
  /** Video time of the state, in seconds from the start (absent in sheets and stills: 0). */
  seconds?: number;
  /** What the stage lays over the state (absent: nothing). */
  overlay?: StageOverlay;
}>;

const NO_ARMS: readonly ArmOverride[] = [];

/** Everything that defines how a character looks in a frame; Task 9 builds it with `CharacterState.of(...)`. */
export class CharacterState {
  readonly #data: StateData;

  private constructor(data: StateData) {
    this.#data = data;
  }

  static of(data: StateData): CharacterState {
    return new CharacterState(data);
  }

  pose(): Pose {
    return this.#data.pose;
  }

  /** The same state in another pose (a character pointing at something). */
  withPose(pose: Pose): CharacterState {
    return new CharacterState({ ...this.#data, pose });
  }

  /** The same state with the stage's overlay over it (its parts replace those of an earlier overlay; the rest stay). */
  withOverlay(overlay: StageOverlay): CharacterState {
    return new CharacterState({ ...this.#data, overlay: { ...this.#data.overlay, ...overlay } });
  }

  /** The overlay's expression when it has one, else the state's own. */
  expression(): Expression {
    return this.#data.overlay?.expression ?? this.#data.expression;
  }

  gaze(): Gaze {
    return this.#data.look;
  }

  isSpeaking(): boolean {
    return this.#data.speaking;
  }

  viseme(): Viseme {
    return this.#data.viseme;
  }

  opening(): number {
    return this.#data.opening;
  }

  eyeClosure(): number {
    return this.#data.blink;
  }

  /** The state's body offset, with the overlay's added (its scale multiplies). */
  bodyOffset(): BodyOffset {
    const { body, overlay } = this.#data;
    const extra = overlay?.body;
    if (extra === undefined) return body;
    return { y: body.y + extra.y, rotation: body.rotation + extra.rotation, scale: body.scale * extra.scale };
  }

  /** The arms the stage takes off the pose (none without an overlay). */
  armOverrides(): readonly ArmOverride[] {
    return this.#data.overlay?.arms ?? NO_ARMS;
  }

  /** Degrees the stage adds to the pose's head tilt (0 without an overlay). */
  headTiltOffset(): number {
    return this.#data.overlay?.headTilt ?? 0;
  }

  /** The time on the whole video: motion that must not restart with each segment (a ghost's bob) follows this. */
  videoSeconds(): number {
    return this.#data.seconds ?? 0;
  }
}
