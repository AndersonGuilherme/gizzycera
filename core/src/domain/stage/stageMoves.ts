import { DomainError } from '../DomainError.ts';
import type { Point } from '../script/SceneElements.ts';
import type { Attachment, MoveEasing, MoveJson, PathKind, Place, PointJson, StageChanges } from '../script/StageElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { MovePath } from './MovePath.ts';
import { MoveTiming, type MoveKind } from './MoveTiming.ts';
import type { StageEventJson } from './StageEvents.ts';
import type { StageState } from './StageState.ts';
import type { PlannedMove, StageContext } from './StageView.ts';
import { extraIn, propIn, type StageScene } from './elementList.ts';
import { elementPoint, heldGround, stillWhere, targetPoint, type Where } from './stagePixels.ts';
import { spotOf } from './stagePlaces.ts';

/** A planned move, the state it starts from and, for an element left unheld, the place it rests on (`placeKey`). */
export type Flight = Readonly<{ move: PlannedMove; from: StageScene; rest?: string }>;
export type PointingPlan = Readonly<{ character: string; side: -1 | 1; start: number }>;
/** One event replayed: the state after it, and what it set going. */
export type EventPlan = Readonly<{ frame: number; after: StageState; flights: readonly Flight[]; pointing?: PointingPlan }>;
/** What every event is replayed with: the drawing context and the track's base scene (where `anchorOf` finds the hands). */
export type Replay = Readonly<{ context: StageContext; base: StageScene }>;

type MoveSpec = Readonly<{ who: string; kind: MoveKind; path: PathKind; easing: MoveEasing; asked?: number; from?: Point; to?: Point; points?: readonly Point[] }>;
type Link = Readonly<{ frame: number; state: StageState; flights: readonly Flight[]; pointing?: PointingPlan }>;
type HandOff = Readonly<{ holder: string; prop: string; kind: MoveKind; changes: StageChanges }>;

const FPS = 30;
// Shorter than this (frame widths) is no move at all: its speed would be infinite (or NaN).
const SHORTEST = 1e-6;

export const stageOf = (state: StageState, replay: Replay): StageScene => ({ scene: state.toScene(), aspect: replay.context.aspect });
const whereOf = (replay: Replay, state: StageState): Where => stillWhere(stageOf(state, replay), replay.context, replay.base);
/** Where an element rests, as a key: equal keys mean nothing moved it since. */
export const placeKey = (element: Readonly<{ position?: Place; at?: Attachment }>): string => JSON.stringify([element.position, element.at]);
const accepted = (before: StageState, after: StageState): boolean => after.problems().length === before.problems().length;

function unlessDomainError(error: unknown): undefined {
  if (!(error instanceof DomainError)) throw error;
  return undefined;
}

/** The path, or `undefined` when the engine refuses it (F8: an arc or a bounce with no target). */
function pathOf(spec: MoveSpec, replay: Replay): MovePath | undefined {
  if (spec.from === undefined) return undefined;
  try {
    return MovePath.of({ kind: spec.path, from: spec.from, to: spec.to, points: spec.points, aspect: replay.context.aspect });
  } catch (error) {
    return unlessDomainError(error);
  }
}

function planned(spec: MoveSpec, start: number, replay: Replay): PlannedMove | undefined {
  const path = pathOf(spec, replay);
  const distance = path?.length() ?? 0;
  if (path === undefined || !(distance > SHORTEST)) return undefined;
  const travel = { distance, easing: spec.easing, kind: spec.kind, mode: replay.context.motion };
  const frames = Math.max(1, Math.ceil(MoveTiming.secondsFor(travel, spec.asked) * FPS - SHORTEST));
  const asked = spec.asked === undefined ? {} : { asked: spec.asked };
  return { who: spec.who, start, frames, ...asked, minimum: MoveTiming.minimumSeconds(travel), kind: spec.kind, easing: spec.easing, distance, path };
}

function restOf(end: StageScene, who: string): string | undefined {
  const element = propIn(end.scene, who) ?? extraIn(end.scene, who);
  const held = element !== undefined && 'at' in element && element.at !== undefined;
  return element === undefined || held ? undefined : placeKey(element);
}

/** A part of an event that `StageState` accepted: the state it leaves, the move it plans and where that starts. */
type Accepted = Readonly<{ next: StageState; spec: MoveSpec; start: Where }>;

function withFlight(link: Link, { next, spec, start }: Accepted, replay: Replay): Link {
  const move = planned(spec, link.frame, replay);
  const flight = move === undefined ? [] : [{ move, from: start.stage, rest: restOf(stageOf(next, replay), spec.who) }];
  return { ...link, state: next, flights: [...link.flights, ...flight] };
}

/** A give or a throw: an arc from the holder's hand (with any hold of the same line already done) to where the prop lands. */
function handedOff(link: Link, handOff: HandOff | undefined, replay: Replay): Link {
  const next = handOff === undefined ? link.state : link.state.apply(handOff.changes);
  if (handOff === undefined || !accepted(link.state, next)) return { ...link, state: next };
  const [start, end] = [whereOf(replay, link.state), whereOf(replay, next)];
  const prop = propIn(start.stage.scene, handOff.prop)!;
  const from = heldGround(start, { ...prop, at: { of: handOff.holder } }) ?? elementPoint(start, handOff.prop);
  const spec: MoveSpec = { who: handOff.prop, kind: handOff.kind, path: 'arc', easing: 'smooth', from, to: elementPoint(end, handOff.prop) };
  return withFlight(link, { next, spec, start }, replay);
}

function moveSpec(move: MoveJson, start: Where, end: Where): MoveSpec {
  const points = move.points?.map((point) => ElementPlacement.pointOf(point, start.context.aspect));
  const from = elementPoint(start, move.who) ?? points?.[0];
  // The end is where the element lands in the state; a move with no `to` keeps none, so an arc without one plans nothing (F8).
  const to = move.to === undefined ? undefined : elementPoint(end, move.who);
  return { who: move.who, kind: 'travel', path: move.path, easing: move.easing ?? 'smooth', asked: move.duration, from, to, points };
}

/** The line's moves, each from where the elements stood before the first one, each ending in the state it leaves. */
function moved(link: Link, moves: readonly MoveJson[], replay: Replay): Link {
  const start = whereOf(replay, link.state);
  return moves.reduce<Link>((current, move) => {
    const next = current.state.apply({ moves: [move] });
    if (!accepted(current.state, next)) return { ...current, state: next };
    return withFlight(current, { next, spec: moveSpec(move, start, whereOf(replay, next)), start }, replay);
  }, link);
}

function pointingOf(where: Where, point: PointJson, frame: number): PointingPlan | undefined {
  const spot = spotOf(where.stage, point.character);
  const target = targetPoint(where, point.at);
  if (spot === undefined || target === undefined) return undefined;
  return { character: point.character, side: (Math.sign(target.x - spot.x) || spot.side) as -1 | 1, start: frame };
}

function pointed(link: Link, point: PointJson | undefined, replay: Replay): Link {
  const next = point === undefined ? link.state : link.state.apply({ point });
  if (point === undefined || !accepted(link.state, next)) return { ...link, state: next };
  return { ...link, state: next, pointing: pointingOf(whereOf(replay, next), point, link.frame) };
}

/** Replays one event in `StageState`'s order; a part it rejects plans nothing (F27: each move starts from the state before it). */
export function eventPlan(before: StageState, event: StageEventJson, replay: Replay): EventPlan {
  const { props, extras, hold, give, throw: thrown, point, moves, ...reactions } = event.changes;
  const staged: Link = { frame: event.frame, state: before.apply({ props, extras, hold }), flights: [] };
  const given = handedOff(staged, give && { holder: give.from, prop: give.prop, kind: 'travel', changes: { give } }, replay);
  const tossed = handedOff(given, thrown && { holder: thrown.character, prop: thrown.prop, kind: 'throw', changes: { throw: thrown } }, replay);
  const reacted = pointed({ ...tossed, state: tossed.state.apply(reactions) }, point, replay);
  const last = moved(reacted, moves ?? [], replay);
  return { frame: event.frame, after: last.state, flights: last.flights, ...(last.pointing && { pointing: last.pointing }) };
}
