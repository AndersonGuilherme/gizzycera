import type { Pose } from '../cast/PoseAndExpression.ts';
import type { ArmOverride } from '../character/ArmOverride.ts';
import { Fps } from '../values/Time.ts';
import { REACH_FRAMES } from './contactMotion.ts';
import type { ContactWindow } from './contactWindows.ts';
import { phased } from './holdWindows.ts';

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
 * (the latest pointing wins), turned toward what they touch. Before its first pose a character holds that pose; one with none stands neutral. A hand
 * (where a held prop sits) depends on it, so the stage asks for the posture at the frame it plans or draws.
 */
export class Postures {
  readonly #poses: readonly PoseChange[];
  readonly #pointing: readonly PointingWindow[];
  readonly #contacts: readonly ContactWindow[];
  // Each character's own pose changes, in frame order: `at` is asked for every character in every frame.
  readonly #own: ReadonlyMap<string, readonly PoseChange[]>;

  private constructor(poses: readonly PoseChange[], pointing: readonly PointingWindow[], contacts: readonly ContactWindow[] = []) {
    this.#poses = poses;
    this.#pointing = pointing;
    this.#contacts = contacts;
    this.#own = new Map([...new Set(poses.map(({ character }) => character))].map((id) => [id, poses.filter(({ character }) => character === id)]));
  }

  static of(poses: readonly PoseChange[] = []): Postures {
    return new Postures([...poses].sort((first, second) => first.frame - second.frame), []);
  }

  /** The same poses with these pointings over them (each lasting `POINT_SECONDS` from its start). */
  withPointing(pointing: readonly Readonly<{ character: string; side: -1 | 1; start: number }>[]): Postures {
    return new Postures(this.#poses, pointing.map((plan) => ({ ...plan, end: plan.start + POINT_FRAMES })), this.#contacts);
  }

  /** The same postures with the run's contacts: an actor turns toward its target from the event to the end of the ease back. */
  withContacts(contacts: readonly ContactWindow[]): Postures {
    return new Postures(this.#poses, this.#pointing, contacts);
  }

  at(character: string, frame: number): Posture {
    const pointing = this.pointingAt(frame).find((window) => window.character === character);
    if (pointing !== undefined) return { pose: 'point', side: pointing.side };
    const own = this.#own.get(character) ?? [];
    const now = own.filter((change) => change.frame <= frame).at(-1) ?? own[0];
    const turned = this.contactsAt(frame).filter((window) => window.actor === character && window.side !== undefined).at(-1);
    const pose = now === undefined ? NEUTRAL : { pose: now.pose };
    return turned === undefined ? pose : { ...pose, side: turned.side };
  }

  /** Every contact of the run, as planned. */
  contacts(): readonly ContactWindow[] {
    return this.#contacts;
  }

  /** The contacts shown at `frame`, as they are then: from their event until their arm has eased back. */
  contactsAt(frame: number): ContactWindow[] {
    return this.#contacts.filter(({ start, end, rise = REACH_FRAMES }) => start <= frame && frame < end + rise).map((window) => phased(window, frame));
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
      ...this.#contacts.flatMap(({ start, end, actor, rise = REACH_FRAMES }) => [{ frame: start, character: actor }, { frame: end + rise, character: actor }]),
      ...this.#contacts.flatMap(({ actor, walks = [] }) => walks.flatMap(({ from, to }) => [{ frame: from, character: actor }, { frame: to, character: actor }])),
    ];
    const keys = new Set<string>();
    return candidates
      .filter(({ frame }) => Number.isFinite(frame))
      .filter(({ frame, character }) => !samePosture(this.at(character, frame), this.at(character, frame - 1)))
      .filter(({ frame, character }) => !keys.has(`${frame}/${character}`) && Boolean(keys.add(`${frame}/${character}`)))
      .sort((first, second) => first.frame - second.frame);
  }
}
