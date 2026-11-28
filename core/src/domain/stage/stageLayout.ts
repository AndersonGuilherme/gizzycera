import type { Point } from '../script/SceneElements.ts';
import type { ExtraInScene, PropInScene } from '../script/StageElements.ts';
import type { PropFacts } from './ElementFacts.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { MoveTiming } from './MoveTiming.ts';
import type { CharacterShift, PlacedExtra, PlacedProp } from './StageView.ts';
import { extraIdOf, propIdOf, type StageScene } from './elementList.ts';
import { placeKey, type Flight } from './stageMoves.ts';
import { openAt, type Ramps } from './stageRamps.ts';
import { propGround, propHeight, type Where } from './stagePixels.ts';
import { spotOf } from './stagePlaces.ts';

/** One frame of a run: the state on stage (with each character's shift), and the moves running or last ended per element. */
export type Moment = Readonly<{ frame: number; where: Where; active: ReadonlyMap<string, Flight>; ended: ReadonlyMap<string, Flight>; ramps: Ramps }>;
export type Feet = Readonly<{ feet: Point; moving: boolean }>;

// Feet closer than this (px) to their base spot are not shifted.
const STILL = 0.5;

export const pointNow = (flight: Flight, frame: number): Point =>
  flight.move.path.pointAt(MoveTiming.progressAt(flight.move.easing, (frame - flight.move.start) / flight.move.frames));

/** The moves running at `frame` and the ones already ended, the latest per element. */
export function flightsAt(flights: readonly Flight[], frame: number): Pick<Moment, 'active' | 'ended'> {
  const running = flights.filter(({ move }) => move.start <= frame && frame < move.start + move.frames);
  const ended = flights.filter(({ move }) => move.start + move.frames <= frame);
  return { active: new Map(running.map((flight) => [flight.move.who, flight])), ended: new Map(ended.map((flight) => [flight.move.who, flight])) };
}

/** A character's feet: along its move, on its spot, or (gone) where its exit ended. */
export function feetAt(moment: Omit<Moment, 'where'>, stage: StageScene, character: string): Feet | undefined {
  const flight = moment.active.get(character);
  if (flight !== undefined) return { feet: pointNow(flight, moment.frame), moving: true };
  const spot = spotOf(stage, character);
  if (spot !== undefined) return { feet: { x: spot.x, y: spot.y }, moving: false };
  const ended = moment.ended.get(character)?.move.path.end();
  return ended === undefined ? undefined : { feet: ended, moving: false };
}

/** The characters whose feet are off their base spot, or moving. */
export function shiftsOf(base: StageScene, feet: ReadonlyMap<string, Feet>): CharacterShift[] {
  return [...feet].flatMap(([character, now]) => {
    const spot = spotOf(base, character);
    const still = spot !== undefined && Math.hypot(now.feet.x - spot.x, now.feet.y - spot.y) < STILL;
    return still && !now.moving ? [] : [{ character, feet: now.feet, moving: now.moving }];
  });
}

/** Where an element that ended a move unheld rests: the end of its path, while nothing has moved it since. */
function restingPoint(moment: Moment, id: string, element: PropInScene | ExtraInScene): Point | undefined {
  const flight = moment.ended.get(id);
  return flight?.rest !== undefined && flight.rest === placeKey(element) ? flight.move.path.end() : undefined;
}

function propPoint(moment: Moment, where: Where, prop: PropInScene): Point | undefined {
  const id = propIdOf(prop);
  const flight = moment.active.get(id);
  if (flight !== undefined) return pointNow(flight, moment.frame);
  return restingPoint(moment, id, prop) ?? propGround(where, prop);
}

/** Everything about a drawn prop but where it is. */
function propLook(moment: Moment, prop: PropInScene, facts: PropFacts): Omit<PlacedProp, 'ground' | 'height'> {
  const id = propIdOf(prop);
  const moving = moment.active.has(id);
  const held = moving || prop.at === undefined ? {} : { heldBy: prop.at.of };
  const motion = prop.motion && { motion: prop.motion };
  const [open, lit] = [openAt(moment.ramps, moment.frame, prop), moment.where.stage.scene.lights !== 'off'];
  return { id, prop: prop.prop, layer: prop.layer ?? facts.layer, ...held, colors: { ...facts.colors, ...prop.colors }, ...motion, open, lit, moving };
}

/** A prop of the library as drawn now; one the library does not know is not drawn (the check reports it). */
export function placedProp(moment: Moment, where: Where, prop: PropInScene): PlacedProp[] {
  const facts = where.context.facts.prop(prop.prop);
  const ground = facts === undefined ? undefined : propPoint(moment, where, prop);
  if (facts === undefined || ground === undefined) return [];
  return [{ ...propLook(moment, prop, facts), ground, height: propHeight(where, prop, facts) }];
}

/** The way a move goes (1 toward the right), or `side` when nothing moves it. */
function headingOf(flight: Flight | undefined, side: -1 | 1): -1 | 1 {
  if (flight === undefined) return side;
  return (Math.sign(flight.move.path.end().x - flight.move.path.start().x) || side) as -1 | 1;
}

/** An extra on its spot, or walking along its move (facing the way it goes). */
export function placedExtra(moment: Moment, where: Where, extra: ExtraInScene): PlacedExtra[] {
  const id = extraIdOf(extra);
  const spot = ElementPlacement.extraSpot(extra, id, where.context.aspect);
  const flight = moment.active.get(id);
  const feet = flight === undefined ? (restingPoint(moment, id, extra) ?? spot) : pointNow(flight, moment.frame);
  const motion = extra.motion && { motion: extra.motion };
  const placed = { ...spot, x: feet.x, y: feet.y, side: headingOf(flight, spot.side) };
  return [{ id, animal: extra.animal, spot: placed, ...motion, colors: extra.colors ?? {}, moving: flight !== undefined }];
}

/** What a running move draws although the state no longer has it: an exiting element and the props it carries off. */
export function leaving(moment: Moment): Readonly<{ props: PlacedProp[]; extras: PlacedExtra[] }> {
  const scene = moment.where.stage.scene;
  const present = new Set([...(scene.props ?? []).map(propIdOf), ...(scene.extras ?? []).map(extraIdOf)]);
  const flights = [...moment.active.values()];
  const props = flights.flatMap((flight) => {
    const where = { ...moment.where, stage: flight.from };
    const gone = (flight.from.scene.props ?? []).filter((prop) => !present.has(propIdOf(prop)) && (propIdOf(prop) === flight.move.who || prop.at?.of === flight.move.who));
    return gone.flatMap((prop) => placedProp(moment, where, prop));
  });
  const extras = flights.flatMap((flight) => (flight.from.scene.extras ?? []).filter((extra) => extraIdOf(extra) === flight.move.who && !present.has(flight.move.who)));
  return { props, extras: extras.flatMap((extra) => placedExtra(moment, moment.where, extra)) };
}
