import type { Point } from '../script/SceneElements.ts';
import type { StageEventJson } from './StageEvents.ts';
import { StageState } from './StageState.ts';
import type { StageTrack } from './StageTrack.ts';
import { POINT_SECONDS, type PlannedMove, type Pointing, type StageContext, type StageView } from './StageView.ts';
import { eventPlan, stageOf, type EventPlan, type Flight, type Replay } from './stageMoves.ts';
import { feetAt, flightsAt, leaving, placedExtra, placedProp, shiftsOf, type Feet, type Moment } from './stageLayout.ts';
import { darknessAt, rampsOf, windAt, type Ramps } from './stageRamps.ts';
import { spotOf } from './stagePlaces.ts';

type Timeline = Readonly<{ replay: Replay; base: StageState; plans: readonly EventPlan[]; flights: readonly Flight[]; ramps: Ramps }>;

const FPS = 30;
const ZERO: Point = { x: 0, y: 0 };

function replayed(base: StageState, events: readonly StageEventJson[], replay: Replay): EventPlan[] {
  const ordered = [...events].sort((first, second) => first.frame - second.frame);
  return ordered.reduce<EventPlan[]>((plans, event) => {
    plans.push(eventPlan(plans.at(-1)?.after ?? base, event, replay));
    return plans;
  }, []);
}

function timelineOf(track: Omit<StageTrack, 'frame'>, context: StageContext): Timeline {
  const base = StageState.of(track.base, context.aspect);
  const replay: Replay = { context, base: { scene: base.toScene(), aspect: context.aspect } };
  const plans = replayed(base, track.events, replay);
  const changes = plans.map((plan, index) => ({ frame: plan.frame, before: (plans[index - 1]?.after ?? base).toScene(), after: plan.after.toScene() }));
  return { replay, base, plans, flights: plans.flatMap((plan) => plan.flights), ramps: rampsOf(replay.base.scene, changes) };
}

/** Each character's feet now, and how far that is from its spot in the base scene (where `anchorOf` finds its hands). */
function momentAt(timeline: Timeline, frame: number): Moment & Readonly<{ feet: ReadonlyMap<string, Feet> }> {
  const state = timeline.plans.filter((plan) => plan.frame <= frame).at(-1)?.after ?? timeline.base;
  const stage = stageOf(state, timeline.replay);
  const partial = { frame, ...flightsAt(timeline.flights, frame), ramps: timeline.ramps };
  const feet = feetMap(timeline, (character) => feetAt(partial, stage, character));
  const shiftOf = (character: string): Point => {
    const [now, spot] = [feet.get(character)?.feet, spotOf(timeline.replay.base, character)];
    return now === undefined || spot === undefined ? ZERO : { x: now.x - spot.x, y: now.y - spot.y };
  };
  return { ...partial, where: { stage, context: timeline.replay.context, shiftOf }, feet };
}

function feetMap(timeline: Timeline, feetOf: (character: string) => Feet | undefined): ReadonlyMap<string, Feet> {
  const characters = timeline.replay.base.scene.characters.map(({ character }) => character);
  return new Map(characters.flatMap((character) => {
    const now = feetOf(character);
    return now === undefined ? [] : [[character, now] as const];
  }));
}

/** The latest pointing of each character still within its `POINT_SECONDS`. */
function pointingAt(plans: readonly EventPlan[], frame: number): Pointing[] {
  const running = plans.flatMap((plan) => plan.pointing ?? []).filter(({ start }) => start <= frame && frame < start + POINT_SECONDS * FPS);
  return [...new Map(running.map(({ character, side }) => [character, { character, side }])).values()];
}

/**
 * Where everything the stage adds is in each frame of a scene run (spec §7): the base scene, then each event in frame
 * order, its moves eased along their paths at a safe speed. A move runs to its end over later events; only a new
 * track (a new scene run) ends it. Nothing here throws: an event `StageState` rejects plans nothing.
 */
export class StageFrames {
  readonly #timeline: Timeline;

  private constructor(timeline: Timeline) {
    this.#timeline = timeline;
  }

  static of(track: Omit<StageTrack, 'frame'>, context: StageContext): StageFrames {
    return new StageFrames(timelineOf(track, context));
  }

  at(frame: number): StageView {
    const moment = momentAt(this.#timeline, frame);
    const { scene } = moment.where.stage;
    const gone = leaving(moment);
    const props = [...(scene.props ?? []).flatMap((prop) => placedProp(moment, moment.where, prop)), ...gone.props];
    const extras = [...(scene.extras ?? []).flatMap((extra) => placedExtra(moment, moment.where, extra)), ...gone.extras];
    const { context } = this.#timeline.replay;
    const shifts = shiftsOf(this.#timeline.replay.base, moment.feet);
    const wind = windAt(this.#timeline.ramps, frame, context.motion);
    return { props, extras, shifts, pointing: pointingAt(this.#timeline.plans, frame), wind, darkness: darknessAt(this.#timeline.ramps, frame) };
  }

  /** Every move of the run, in the order they start. */
  moves(): readonly PlannedMove[] {
    return this.#timeline.flights.map((flight) => flight.move);
  }
}
