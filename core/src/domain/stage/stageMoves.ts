import { isPosition, type HoldJson, type MoveJson, type PointJson, type StageChanges, type Target } from '../script/StageElements.ts';
import { moveSpec } from './moveSpecs.ts';
import { contactPlan } from './contactPlans.ts';
import type { ContactPlan } from './contactWindows.ts';
import type { Point } from '../script/SceneElements.ts';
import type { MoveKind } from './MoveTiming.ts';
import type { StageEventJson } from './StageEvents.ts';
import type { StageState } from './StageState.ts';
import { extraIdOf, extraIn, kindIn, propIdOf, propIn, type StageScene } from './elementList.ts';
import { fitted, planned, reaimed } from './flightPlans.ts';
import { cutAt, placeKey, stageOf, type Aim, type Flight, type MoveSpec, type Replay } from './stageFlight.ts';
import { drawnPoint, momentOf, type Moment } from './stageLayout.ts';
import { anchorName, castOf, elementPoint, targetPoint, type Where } from './stagePixels.ts';
import { spotOf } from './stagePlaces.ts';
import type { Ramps } from './stageRamps.ts';

export type PointingPlan = Readonly<{ character: string; side: -1 | 1; start: number }>;
/** The run replayed up to an event: the state after it, every flight so far (earlier ones cut where later ones took over). */
export type EventPlan = Readonly<{ frame: number; after: StageState; flights: readonly Flight[]; pointing?: PointingPlan; contacts?: readonly ContactPlan[] }>;

type Link = Readonly<{ frame: number; state: StageState; flights: readonly Flight[]; pointing?: PointingPlan }>;
type HandOff = Readonly<{ prop: string; kind: MoveKind; changes: StageChanges }>;
/** A part of an event that `StageState` accepted: the state it leaves, the move it plans and the moment that starts at. */
type Accepted = Readonly<{ next: StageState; spec: MoveSpec; start: Moment }>;

const NO_RAMPS: Ramps = { wind: [], lights: [], open: [], lit: [] };
const accepted = (before: StageState, after: StageState): boolean => after.problems().length === before.problems().length;
const momentAt = (link: Link, replay: Replay): Moment =>
  momentOf({ flights: link.flights, stage: stageOf(link.state, replay), frame: link.frame, replay, ramps: NO_RAMPS });
function endOf(start: Moment, next: StageState, replay: Replay): Where {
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
function withFlight(link: Link, { next, spec, start }: Accepted, replay: Replay): Link {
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

/** From where a moving (or resting) prop is drawn to the hand that takes it; none for a still prop. */
function reachOf(start: Moment, end: Where, id: string): Readonly<{ from: Point; to: Point }> | undefined {
  const [from, to] = [drawnPoint(start, id), elementPoint(end, id)];
  return from !== undefined && to !== undefined ? { from, to } : undefined;
}

/** A hold eases the prop into the hand along a straight leg, from wherever it is drawn: nothing snaps to a hand. */
function held(link: Link, hold: HoldJson | undefined, replay: Replay): Link {
  const next = hold === undefined ? link.state : link.state.apply({ hold });
  if (hold === undefined || !accepted(link.state, next)) return { ...link, state: next };
  const start = momentAt(link, replay);
  const reach = reachOf(start, endOf(start, next, replay), hold.prop);
  if (reach === undefined) return { ...link, state: next };
  const spec: MoveSpec = { who: hold.prop, kind: 'travel', path: 'points', easing: 'smooth', ...reach, points: [reach.from, reach.to], grasp: hold.character };
  return withFlight(link, { next, spec, start }, replay);
}

/**
 * A give or a throw, at its own frame: an arc from where the prop is drawn then (in a hand, still easing into one, or
 * flying) to where it lands, cutting whatever moved it before.
 */
function handedOff(link: Link, handOff: HandOff | undefined, replay: Replay): Link {
  const next = handOff === undefined ? link.state : link.state.apply(handOff.changes);
  if (handOff === undefined || !accepted(link.state, next)) return { ...link, state: next };
  const start = momentAt(link, replay);
  const to = elementPoint(endOf(start, next, replay), handOff.prop);
  const spec: MoveSpec = { who: handOff.prop, kind: handOff.kind, path: 'arc', easing: 'smooth', from: drawnPoint(start, handOff.prop), to };
  return withFlight(link, { next, spec, start }, replay);
}

/** The line's moves, and the elements already drawn before its event (on stage in an earlier frame of the run). */
type Moves = Readonly<{ moves: readonly MoveJson[]; shown: ReadonlySet<string> }>;

// A fly-across of an element already drawn starts where it is; one that opens the run, or of an element the line adds,
// comes in from the edge.
const fromHere = (spec: MoveSpec, shown: ReadonlySet<string>): MoveSpec => (spec.path === 'fly-across' && shown.has(spec.who) ? { ...spec, here: true } : spec);

/** The line's moves, each from where its element is drawn when the line's moves begin, each ending in the state it leaves. */
function moved(link: Link, { moves, shown }: Moves, replay: Replay): Link {
  return moves.reduce<Link>((current, move) => {
    const next = current.state.apply({ moves: [move] });
    if (!accepted(current.state, next)) return { ...current, state: next };
    const start = momentAt({ ...current, state: link.state }, replay);
    return withFlight(current, { next, spec: fromHere(moveSpec(move, start, endOf(start, next, replay)), shown), start }, replay);
  }, link);
}

// What was on stage before the event, when anything was drawn before it (the run's first frame shows nothing earlier).
function shownBefore(state: StageState, frame: number): ReadonlySet<string> {
  const scene = state.toScene();
  return new Set(frame > 0 ? [...(scene.props ?? []).map(propIdOf), ...(scene.extras ?? []).map(extraIdOf), ...scene.characters.map(({ character }) => character)] : []);
}

const drawnTarget = (moment: Moment, at: Target): Point | undefined =>
  (typeof at === 'object' || isPosition(at) ? targetPoint(moment.where, at) : drawnPoint(moment, at));
const ownSide = (moment: Moment, character: string): -1 | 1 => spotOf(moment.where.cast, character)?.side ?? 1;

/** Toward the target as both are drawn at that frame (a walking character points from where it is). */
function pointingOf(moment: Moment, point: PointJson): PointingPlan | undefined {
  const feet = moment.feet.get(point.character)?.feet;
  const target = drawnTarget(moment, point.at);
  if (feet === undefined || target === undefined) return undefined;
  return { character: point.character, side: (Math.sign(target.x - feet.x) || ownSide(moment, point.character)) as -1 | 1, start: moment.frame };
}

function pointed(link: Link, point: PointJson | undefined, replay: Replay): Link {
  const next = point === undefined ? link.state : link.state.apply({ point });
  if (point === undefined || !accepted(link.state, next)) return { ...link, state: next };
  return { ...link, state: next, pointing: pointingOf(momentAt({ ...link, state: next }, replay), point) };
}

/**
 * Replays one event in `StageState`'s order, then its touch (a walk into reach after the line's moves); a part it rejects
 * plans nothing (F27: each move starts from the state before it).
 */
export function eventPlan(event: StageEventJson, before: Readonly<{ state: StageState; flights: readonly Flight[] }>, replay: Replay): EventPlan {
  const { props, extras, hold, give, throw: thrown, point, moves, ...reactions } = event.changes;
  const staged = held({ frame: event.frame, state: before.state.apply({ props, extras }), flights: before.flights }, hold, replay);
  const given = handedOff(staged, give && { prop: give.prop, kind: 'travel', changes: { give } }, replay);
  const tossed = handedOff(given, thrown && { prop: thrown.prop, kind: 'throw', changes: { throw: thrown } }, replay);
  const reacted = pointed({ ...tossed, state: tossed.state.apply(reactions) }, point, replay);
  const shown = shownBefore(before.state, event.frame);
  const last = moved(reacted, { moves: moves ?? [], shown }, replay);
  const { link, contact } = contactPlan(last, event.changes.touch, { replay, walk: (current, move) => moved(current, { moves: [move], shown }, replay) });
  return { frame: event.frame, after: link.state, flights: link.flights, ...(link.pointing && { pointing: link.pointing }), ...(contact && { contacts: [contact] }) };
}
