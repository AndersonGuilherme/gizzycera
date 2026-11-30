import type { StageState } from './StageState.ts';
import { extraIn, kindIn, propIn, type StageScene } from './elementList.ts';
import { fitted, planned, reaimed } from './flightPlans.ts';
import { cutAt, placeKey, stageOf, type Aim, type Flight, type MoveSpec, type Replay } from './stageFlight.ts';
import { momentOf, type Moment } from './stageLayout.ts';
import { anchorName, castOf, type Where } from './stagePixels.ts';
import type { Ramps } from './stageRamps.ts';

/** A character points toward `side` from `start` (run frames). */
export type PointingPlan = Readonly<{ character: string; side: -1 | 1; start: number }>;
/** The run replayed up to a part of an event: its frame, the state, every flight so far and the pointing it found. */
export type Link = Readonly<{ frame: number; state: StageState; flights: readonly Flight[]; pointing?: PointingPlan }>;
/** A part of an event that `StageState` accepted: the state it leaves, the move it plans and the moment that starts at. */
export type Accepted = Readonly<{ next: StageState; spec: MoveSpec; start: Moment }>;

const NO_RAMPS: Ramps = { wind: [], lights: [], open: [], lit: [] };
export const accepted = (before: StageState, after: StageState): boolean => after.problems().length === before.problems().length;
export const momentAt = (link: Link, replay: Replay): Moment =>
  momentOf({ flights: link.flights, stage: stageOf(link.state, replay), frame: link.frame, replay, ramps: NO_RAMPS });
export function endOf(start: Moment, next: StageState, replay: Replay): Where {
  const stage = stageOf(next, replay);
  return { ...start.where, stage, cast: castOf(stage, replay.base) };
}

function restOf(end: StageScene, who: string): Readonly<{ rest?: string }> {
  const element = propIn(end.scene, who) ?? extraIn(end.scene, who);
  const held = element !== undefined && 'at' in element && element.at !== undefined;
  return element === undefined || held ? {} : { rest: placeKey(element) };
}

/** A prop that lands in a character's hand aims at that hand as it is when the flight starts. */
function aimOf(end: StageScene, who: string, start: Moment): Readonly<{ aim?: Aim }> {
  const holder = propIn(end.scene, who)?.at?.of;
  if (holder === undefined || kindIn(end.scene, holder) !== 'character') return {};
  const anchor = anchorName(propIn(end.scene, who)!.at!.anchor);
  return { aim: { holder, anchor, shift: start.where.shiftOf(holder) } };
}

/** The flight takes over from any move of the same element still running; a character's walk re-aims what flies to its hand. */
export function withFlight(link: Link, { next, spec, start }: Accepted, replay: Replay): Link {
  const move = planned(spec, link.frame, replay);
  if (move === undefined) return { ...link, state: next };
  const end = stageOf(next, replay);
  const flights = cutAt(link.flights, spec.who, link.frame);
  const scope = { flights, stage: end, replay, ramps: NO_RAMPS };
  const flight: Flight = { move, spec, from: start.where.stage, ...restOf(end, spec.who), ...aimOf(end, spec.who, start) };
  const all = [...flights, flight.aim === undefined ? flight : fitted(flight, scope)];
  const walking = kindIn(start.where.stage.scene, spec.who) === 'character';
  return { ...link, state: next, flights: walking ? reaimed({ ...scope, flights: all, frame: link.frame }, spec.who) : all };
}
