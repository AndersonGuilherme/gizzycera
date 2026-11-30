import type { Point } from '../script/SceneElements.ts';
import type { ExtraInScene, PropInScene } from '../script/StageElements.ts';
import type { PropFacts } from './ElementFacts.ts';
import { contactPosture } from './contactFrames.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import type { CharacterShift, PlacedExtra, PlacedProp } from './StageView.ts';
import { extraIdOf, extraIn, kindIn, propIdOf, propIn, type StageScene } from './elementList.ts';
import { endedBy, FPS, placeKey, pointNow, runsAt, shiftFrom, waitingAt, type Flight, type Replay } from './stageFlight.ts';
import { litAt, openAt, type Ramps } from './stageRamps.ts';
import { castOf, elementPoint, propGround, propHeight, type Where } from './stagePixels.ts';
import { spotOf } from './stagePlaces.ts';

export type Feet = Readonly<{ feet: Point; moving: boolean }>;
/** One frame of a run: the state on stage, each character's feet (and so its shift), and the moves running or last ended. */
export type Moment = Readonly<{
  frame: number;
  where: Where;
  active: ReadonlyMap<string, Flight>;
  ended: ReadonlyMap<string, Flight>;
  waiting: ReadonlyMap<string, Point>;
  feet: ReadonlyMap<string, Feet>;
  ramps: Ramps;
}>;
/** What a moment is built from: the flights so far, the state on stage at `frame`. */
export type Scope = Readonly<{ flights: readonly Flight[]; stage: StageScene; frame: number; replay: Replay; ramps: Ramps }>;
type Timing = Pick<Moment, 'frame' | 'active' | 'ended' | 'waiting'>;

// Feet closer than this (px) to their base spot are not shifted.
const STILL = 0.5;
const UNSHIFTED = (): Point => ({ x: 0, y: 0 });

const spotPoint = (stage: StageScene, character: string): Point | undefined => {
  const spot = spotOf(stage, character);
  return spot === undefined ? undefined : { x: spot.x, y: spot.y };
};

function timingOf(flights: readonly Flight[], frame: number, replay: Replay): Timing {
  const running = flights.filter((flight) => runsAt(flight, frame));
  const ended = flights.filter((flight) => endedBy(flight, frame));
  const [active, done] = [new Map(running.map((flight) => [flight.move.who, flight])), new Map(ended.map((flight) => [flight.move.who, flight]))];
  return { frame, active, ended: done, waiting: waitingAt(flights, frame, replay.entrances) };
}

/** Off screen waiting for its entrance, or on its spot while it is on stage. */
function standingAt(timing: Timing, where: Pick<Where, 'stage' | 'cast'>, character: string): Point | undefined {
  const onStage = kindIn(where.stage.scene, character) === 'character';
  return timing.waiting.get(character) ?? (onStage ? spotPoint(where.cast, character) : undefined);
}

/** A character's feet: along its move, off screen before its entrance, on its spot, or (gone) where its exit ended. */
function feetAt(timing: Timing, where: Pick<Where, 'stage' | 'cast'>, character: string): Feet | undefined {
  const flight = timing.active.get(character);
  if (flight !== undefined) return { feet: pointNow(flight, timing.frame, UNSHIFTED), moving: true };
  const spot = standingAt(timing, where, character);
  if (spot !== undefined) return { feet: spot, moving: false };
  const ended = timing.ended.get(character)?.move.path.end();
  return ended === undefined ? undefined : { feet: ended, moving: false };
}

export function momentOf(scope: Scope): Moment {
  const timing = timingOf(scope.flights, scope.frame, scope.replay);
  const placing = { stage: scope.stage, cast: castOf(scope.stage, scope.replay.base) };
  const characters = scope.replay.base.scene.characters.map(({ character }) => character);
  const feet = new Map(characters.flatMap((character) => {
    const now = feetAt(timing, placing, character);
    return now === undefined ? [] : [[character, now] as const];
  }));
  const shiftOf = (character: string): Point => shiftFrom(spotPoint(scope.replay.base, character), feet.get(character)?.feet);
  const postureOf = (character: string) => contactPosture(moment, scope.replay.postures, character);
  const moment: Moment = { ...timing, feet, ramps: scope.ramps, where: { ...placing, context: scope.replay.context, shiftOf, postureOf } };
  return moment;
}

/** The characters whose feet are off their base spot, or moving. */
export function shiftsOf(base: StageScene, moment: Moment): CharacterShift[] {
  return [...moment.feet].flatMap(([character, now]) => {
    const spot = spotPoint(base, character);
    const still = spot !== undefined && Math.hypot(now.feet.x - spot.x, now.feet.y - spot.y) < STILL;
    return still && !now.moving ? [] : [{ character, feet: now.feet, moving: now.moving }];
  });
}

/** Where an element that ended a move unheld rests: the end of its path, while nothing has moved it since. */
function restingPoint(moment: Moment, id: string, element: PropInScene | ExtraInScene): Point | undefined {
  const flight = moment.ended.get(id);
  return flight?.rest !== undefined && flight.rest === placeKey(element) ? flight.move.path.end() : undefined;
}

/** Along its move, or off screen waiting for its first move, an entrance. */
const flyingPoint = (moment: Moment, id: string): Point | undefined => {
  const flight = moment.active.get(id);
  return flight === undefined ? moment.waiting.get(id) : pointNow(flight, moment.frame, moment.where.shiftOf);
};

function restedPoint(moment: Moment, id: string): Point | undefined {
  const { scene } = moment.where.stage;
  const element = propIn(scene, id) ?? extraIn(scene, id);
  return element === undefined ? undefined : restingPoint(moment, id, element);
}

/** Where an element is drawn now: along its move, where its last move left it, or on its place (in a hand: the hand now). */
export function drawnPoint(moment: Moment, id: string): Point | undefined {
  if (kindIn(moment.where.stage.scene, id) === 'character') return moment.feet.get(id)?.feet;
  return flyingPoint(moment, id) ?? restedPoint(moment, id) ?? elementPoint(moment.where, id);
}


const propPoint = (moment: Moment, where: Where, prop: PropInScene): Point | undefined =>
  flyingPoint(moment, propIdOf(prop)) ?? restingPoint(moment, propIdOf(prop), prop) ?? propGround(where, prop);

const travelOf = (moment: Moment, flight: Flight | undefined): number => (flight === undefined ? 0 : (moment.frame - flight.move.start) / FPS);

/** Everything about a drawn prop but where it is. */
function propLook(moment: Moment, prop: PropInScene, facts: PropFacts): Omit<PlacedProp, 'ground' | 'height'> {
  const id = propIdOf(prop);
  const flight = moment.active.get(id);
  const moving = flight !== undefined;
  const travelSeconds = travelOf(moment, flight);
  const holder = moving ? flight.spec.grasp : prop.at?.of;
  const held = holder === undefined ? {} : { heldBy: holder };
  const motion = prop.motion && { motion: prop.motion };
  const [open, lit] = [openAt(moment.ramps, moment.frame, prop), litAt(moment.ramps, moment.frame, prop)];
  return { id, prop: prop.prop, layer: prop.layer ?? facts.layer, ...held, colors: { ...facts.colors, ...prop.colors }, ...motion, open, lit, moving, travelSeconds };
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
  const feet = flyingPoint(moment, id) ?? restingPoint(moment, id, extra) ?? spot;
  const motion = extra.motion && { motion: extra.motion };
  const placed = { ...spot, x: feet.x, y: feet.y, side: headingOf(moment.active.get(id), spot.side) };
  return [{ id, animal: extra.animal, spot: placed, ...motion, colors: extra.colors ?? {}, moving: moment.active.has(id) }];
}
