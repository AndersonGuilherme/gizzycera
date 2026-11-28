import type { StageEventJson } from './StageEvents.ts';
import { StageState } from './StageState.ts';
import type { StageTrack } from './StageTrack.ts';
import { POINT_SECONDS, type PlannedMove, type Pointing, type StageContext, type StageView } from './StageView.ts';
import type { StageScene } from './elementList.ts';
import { FPS, stageOf, type Flight, type Replay } from './stageFlight.ts';
import { momentOf, placedExtra, placedProp, shiftsOf } from './stageLayout.ts';
import { leaving } from './stageLeaving.ts';
import { eventPlan, type EventPlan } from './stageMoves.ts';
import { blowingAt, darknessAt, rampsOf, windAt, type Ramps } from './stageRamps.ts';

/** The replayed run: each event's plan and the stage after it (built once), every flight, and the ramps. */
type Timeline = Readonly<{ replay: Replay; plans: readonly EventPlan[]; stages: readonly StageScene[]; flights: readonly Flight[]; ramps: Ramps }>;

function replayed(base: StageState, events: readonly StageEventJson[], replay: Replay): EventPlan[] {
  const ordered = [...events].sort((first, second) => first.frame - second.frame);
  return ordered.reduce<EventPlan[]>((plans, event) => {
    const last = plans.at(-1);
    plans.push(eventPlan(event, { state: last?.after ?? base, flights: last?.flights ?? [] }, replay));
    return plans;
  }, []);
}

function timelineOf(track: Omit<StageTrack, 'frame'>, context: StageContext): Timeline {
  const base = StageState.of(track.base, context.aspect);
  const replay: Replay = { context, base: { scene: base.toScene(), aspect: context.aspect } };
  const plans = replayed(base, track.events, replay);
  const stages = [replay.base, ...plans.map((plan) => stageOf(plan.after, replay))];
  const changes = plans.map((plan, index) => ({ frame: plan.frame, before: stages[index]!.scene, after: stages[index + 1]!.scene }));
  const flights = [...(plans.at(-1)?.flights ?? [])].sort((first, second) => first.move.start - second.move.start);
  return { replay, plans, stages, flights, ramps: rampsOf(replay.base.scene, changes) };
}

/** The latest pointing of each character still within its `POINT_SECONDS`. */
function pointingAt(plans: readonly EventPlan[], frame: number): Pointing[] {
  const running = plans.flatMap((plan) => plan.pointing ?? []).filter(({ start }) => start <= frame && frame < start + POINT_SECONDS * FPS);
  return [...new Map(running.map(({ character, side }) => [character, { character, side }])).values()];
}

/**
 * Where everything the stage adds is in each frame of a scene run (spec §7): the base scene, then each event in frame
 * order, its moves eased along their paths at a safe speed. A move runs to its end over later events, unless a later
 * move, hand-off or hold of the same element takes over from where it is drawn; only a new track (a new scene run)
 * ends them all. Nothing here throws: an event `StageState` rejects plans nothing; a frame that is not a number is 0 and an
 * infinite one is clamped to the nearest finite frame.
 */
export class StageFrames {
  readonly #timeline: Timeline;

  private constructor(timeline: Timeline) {
    this.#timeline = timeline;
  }

  static of(track: Omit<StageTrack, 'frame'>, context: StageContext): StageFrames {
    return new StageFrames(timelineOf(track, context));
  }

  at(asked: number): StageView {
    const frame = Number.isNaN(asked) ? 0 : Math.min(Number.MAX_SAFE_INTEGER, Math.max(Number.MIN_SAFE_INTEGER, asked));
    const { replay, plans, stages, flights, ramps } = this.#timeline;
    const stage = stages[plans.filter((plan) => plan.frame <= frame).length]!;
    const moment = momentOf({ flights, stage, frame, replay, ramps });
    const gone = leaving(moment);
    const props = [...(stage.scene.props ?? []).flatMap((prop) => placedProp(moment, moment.where, prop)), ...gone.props];
    const extras = [...(stage.scene.extras ?? []).flatMap((extra) => placedExtra(moment, moment.where, extra)), ...gone.extras];
    const wind = windAt(ramps, frame, replay.context.motion);
    const air = { wind, blowing: blowingAt(ramps, frame), darkness: darknessAt(ramps, frame) };
    return { props, extras, shifts: shiftsOf(replay.base, moment), pointing: pointingAt(plans, frame), ...air };
  }

  /** Every move of the run, in the order they start (one a later move of the same line superseded is left out). */
  moves(): readonly PlannedMove[] {
    return this.#timeline.flights.map((flight) => flight.move);
  }
}
