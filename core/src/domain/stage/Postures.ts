import type { Pose } from '../cast/PoseAndExpression.ts';
import type { ArmOverride } from '../character/ArmOverride.ts';
import { Fps } from '../values/Time.ts';

/** A character takes `pose` from `frame` on (run frames), as its line or a beat sets it. */
export type PoseChange = Readonly<{ frame: number; character: string; pose: Pose }>;
/** A pointing pose shown over `start <= frame < end`, turned to `side`. */
export type PointingWindow = Readonly<{ character: string; side: -1 | 1; start: number; end: number }>;
/** How a character holds its body in a frame: its pose, the side it turns to (absent: its own) and the arms the stage overrides. */
export type Posture = Readonly<{ pose: Pose; side?: -1 | 1; arms?: readonly ArmOverride[] }>;
/** A frame where a character's posture is not the one of the frame before. */
export type PostureTurn = Readonly<{ frame: number; character: string }>;

/** How long a pointing pose lasts after its event, in seconds. */
export const POINT_SECONDS = 2;
const POINT_FRAMES = POINT_SECONDS * Fps.DEFAULT.value();
const NEUTRAL: Posture = { pose: 'neutral' };

const samePosture = (first: Posture, second: Posture): boolean => first.pose === second.pose && first.side === second.side;

/**
 * Each character's posture over a scene run: the poses its lines and beats give it, and the stage's pointing over them
 * (the latest pointing wins). Before its first pose a character holds that pose; one with none stands neutral. A hand
 * (where a held prop sits) depends on it, so the stage asks for the posture at the frame it plans or draws.
 */
export class Postures {
  readonly #poses: readonly PoseChange[];
  readonly #pointing: readonly PointingWindow[];

  private constructor(poses: readonly PoseChange[], pointing: readonly PointingWindow[]) {
    this.#poses = poses;
    this.#pointing = pointing;
  }

  static of(poses: readonly PoseChange[] = []): Postures {
    return new Postures([...poses].sort((first, second) => first.frame - second.frame), []);
  }

  /** The same poses with these pointings over them (each lasting `POINT_SECONDS` from its start). */
  withPointing(pointing: readonly Readonly<{ character: string; side: -1 | 1; start: number }>[]): Postures {
    return new Postures(this.#poses, pointing.map((plan) => ({ ...plan, end: plan.start + POINT_FRAMES })));
  }

  at(character: string, frame: number): Posture {
    const pointing = this.pointingAt(frame).find((window) => window.character === character);
    if (pointing !== undefined) return { pose: 'point', side: pointing.side };
    const own = this.#poses.filter((change) => change.character === character);
    const now = own.filter((change) => change.frame <= frame).at(-1) ?? own[0];
    return now === undefined ? NEUTRAL : { pose: now.pose };
  }

  /** The latest pointing of each character shown at `frame`. */
  pointingAt(frame: number): PointingWindow[] {
    const shown = this.#pointing.filter(({ start, end }) => start <= frame && frame < end);
    return [...new Map(shown.map((window) => [window.character, window])).values()];
  }

  /** Every frame where a character's posture changes (a pose, a pointing starting or ending), in frame order. */
  turns(): PostureTurn[] {
    const candidates = [
      ...this.#poses.map(({ frame, character }) => ({ frame, character })),
      ...this.#pointing.flatMap(({ start, end, character }) => [{ frame: start, character }, { frame: end, character }]),
    ];
    const keys = new Set<string>();
    return candidates
      .filter(({ frame, character }) => !samePosture(this.at(character, frame), this.at(character, frame - 1)))
      .filter(({ frame, character }) => !keys.has(`${frame}/${character}`) && Boolean(keys.add(`${frame}/${character}`)))
      .sort((first, second) => first.frame - second.frame);
  }
}
