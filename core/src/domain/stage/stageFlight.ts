import type { Point } from '../script/SceneElements.ts';
import type { Attachment, CharacterAnchor, MoveEasing, PathKind, Place } from '../script/StageElements.ts';
import { Fps } from '../values/Time.ts';
import { MoveTiming, type MoveKind } from './MoveTiming.ts';
import type { Postures } from './Postures.ts';
import type { StageState } from './StageState.ts';
import type { PlannedMove, StageContext } from './StageView.ts';
import type { StageScene } from './elementList.ts';

/** Frames per second of every stage clock (run frames). */
export const FPS = Fps.DEFAULT.value();

/**
 * What every event is replayed with: the drawing context, the track's base scene (where `anchorOf` finds the hands) and
 * each character's posture over the run (which hand it is).
 */
export type Replay = Readonly<{ context: StageContext; base: StageScene; postures: Postures; entrances?: Entrances }>;
/** Where each element whose first move in the run is an entrance waits off screen, and the frame that entrance starts. */
export type Entrances = ReadonlyMap<string, Readonly<{ frame: number; at: Point }>>;
/** A move to plan, in video px. */
export type MoveSpec = Readonly<{
  who: string;
  kind: MoveKind;
  path: PathKind;
  easing: MoveEasing;
  asked?: number;
  from?: Point;
  to?: Point;
  points?: readonly Point[];
  /** A hold easing the prop into this character's hand: it is already held (drawn `heldBy` it) while it eases. */
  grasp?: string;
  /** A fly-across that starts where the element is drawn (not at the edge): it was on stage before. */
  here?: boolean;
  /** An entrance coming in from this x (px) off the frame, not the edge's own: a pair keeps its offset. */
  edge?: number;
}>;
/**
 * The flight follows `holder`'s hand: the whole path is carried along by how far the holder walked since `shift` was
 * taken, so it starts where it was drawn and lands in the hand where it is. (A blend that grows with the progress would
 * add the walk again on top of it, and could never be slowed under the cap while the holder walks.)
 */
export type Aim = Readonly<{ holder: string; anchor: CharacterAnchor; shift: Point }>;
/**
 * A planned move as it is drawn: the state it starts from, the place it rests on when it ends unheld (`placeKey`), the
 * frame a later move of the same element cut it at (`until`), and the hand it aims at.
 */
export type Flight = Readonly<{ move: PlannedMove; spec: MoveSpec; from: StageScene; rest?: string; until?: number; aim?: Aim }>;
export type ShiftOf = (character: string) => Point;

const ZERO: Point = { x: 0, y: 0 };

export const stageOf = (state: StageState, replay: Replay): StageScene => ({ scene: state.toScene(), aspect: replay.context.aspect });
/** Where an element rests, as a key: equal keys mean nothing moved it since. */
export const placeKey = (element: Readonly<{ position?: Place; at?: Attachment }>): string => JSON.stringify([element.position, element.at]);
/** How far `now` is from `was` (nothing when either is unknown). */
export const shiftFrom = (was: Point | undefined, now: Point | undefined): Point =>
  (was === undefined || now === undefined ? ZERO : { x: now.x - was.x, y: now.y - was.y });

const endOf = (flight: Flight): number => Math.min(flight.until ?? Number.POSITIVE_INFINITY, flight.move.start + flight.move.frames);
export const runsAt = (flight: Flight, frame: number): boolean => flight.move.start <= frame && frame < endOf(flight);
/** Ended on its own (not cut by a later move). */
export const endedBy = (flight: Flight, frame: number): boolean => flight.until === undefined && flight.move.start + flight.move.frames <= frame;

/** The point drawn at `frame`: along the path, plus (aimed) the holder's walk since the flight was planned. */
export function pointNow(flight: Flight, frame: number, shiftOf: ShiftOf): Point {
  const progress = MoveTiming.progressAt(flight.move.easing, (frame - flight.move.start) / flight.move.frames);
  const point = flight.move.path.pointAt(progress);
  if (flight.aim === undefined) return point;
  const walked = shiftFrom(flight.aim.shift, shiftOf(flight.aim.holder));
  return { x: point.x + walked.x, y: point.y + walked.y };
}

/** The flights with `who`'s running one cut at `frame`; one that would not have run at all is dropped (superseded). */
export function cutAt(flights: readonly Flight[], who: string, frame: number): Flight[] {
  return flights.flatMap((flight) => {
    if (flight.move.who !== who || !runsAt(flight, frame)) return [flight];
    return flight.move.start === frame ? [] : [{ ...flight, until: frame }];
  });
}

/** The elements whose first move of `flights` is an entrance (`enter-*`): where it starts, and when. */
export function entrancesOf(flights: readonly Flight[]): Entrances {
  const first = new Map<string, Flight>();
  flights.forEach((flight) => {
    const known = first.get(flight.move.who);
    if (known === undefined || flight.move.start < known.move.start) first.set(flight.move.who, flight);
  });
  const entering = [...first.values()].filter((flight) => flight.spec.path.startsWith('enter-'));
  return new Map(entering.map((flight) => [flight.move.who, { frame: flight.move.start, at: flight.move.path.start() }]));
}

/**
 * Where each element whose first move in the run is an entrance still to come waits: off screen, where that entrance
 * starts (so it is not drawn on its place and then jumps off). `known` are the run's entrances found before planning it
 * (A1): while the run is planned, a flight aimed at a character waiting for its entrance sees it where it is drawn.
 */
export function waitingAt(flights: readonly Flight[], frame: number, known: Entrances = new Map()): Map<string, Point> {
  const movedBefore = (who: string, start: number) => flights.some((flight) => flight.move.who === who && flight.move.start < start);
  const ahead = [...known].filter(([who, entrance]) => !movedBefore(who, entrance.frame));
  const entrances = new Map([...ahead, ...entrancesOf(flights)]);
  return new Map([...entrances].filter(([, entrance]) => entrance.frame > frame).map(([who, entrance]) => [who, entrance.at]));
}
