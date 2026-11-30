import type { StageEventJson } from './StageEvents.ts';
import { StageState } from './StageState.ts';
import type { StageTrack } from './StageTrack.ts';
import type { PlannedMove, Pointing, StageContext, StageView } from './StageView.ts';
import type { StageScene } from './elementList.ts';
import { Postures } from './Postures.ts';
import { contactReaches } from './contactFrames.ts';
import { frontsOf } from './contactFronts.ts';
import { responsesAt } from './contactResponses.ts';
import { tiltedProps } from './contactTilts.ts';
import { contactPops, type ContactWindow } from './contactWindows.ts';
import { phased, runWindows } from './holdWindows.ts';
import { hugFronts } from './hugFrames.ts';
import { hugSteps } from './hugSteps.ts';
import { entrancesOf, stageOf, type Flight, type Replay } from './stageFlight.ts';
import { momentOf, shiftsOf, type Moment } from './stageLayout.ts';
import { placedExtra, placedProp } from './stagePlaced.ts';
import type { Point } from '../script/SceneElements.ts';
import { leaving } from './stageLeaving.ts';
import { eventPlan, type EventPlan } from './stageMoves.ts';
import { blowingAt, darknessAt, rampsOf, windAt, type Ramps } from './stageRamps.ts';
import { turnPlan, type Replayed } from './stageTurns.ts';

/** The latest pointing of each character shown at `frame`. */
const pointingAt = (postures: Postures, frame: number): Pointing[] => postures.pointingAt(frame).map(({ character, side }) => ({ character, side }));

/** The replayed run: each event's plan and the stage after it (built once), every flight, and the ramps. */
type Timeline = Readonly<{
  replay: Replay; plans: readonly EventPlan[]; stages: readonly StageScene[]; flights: readonly Flight[]; ramps: Ramps; contacts: readonly ContactWindow[];
}>;

type Step = Readonly<{ frame: number; turn: boolean; plan: (before: Replayed) => EventPlan }>;

/**
 * The events, the posture turns and the hugs' steps back in frame order; at one frame, the turns first (an event there sees
 * the new hands), then a step back (a move of the next line there takes over from it).
 */
function replayed(base: StageState, events: readonly StageEventJson[], replay: Replay): EventPlan[] {
  const turns = replay.postures.turns().map((turn): Step => ({ frame: turn.frame, turn: true, plan: (before) => turnPlan(turn, before, replay) }));
  const changes = events.map((event): Step => ({ frame: event.frame, turn: false, plan: (before) => eventPlan(event, before, replay) }));
  const backs = hugSteps(replay.postures.contacts(), replay).map((step): Step => ({ ...step, turn: false }));
  const steps = [...turns, ...backs, ...changes].sort((first, second) => first.frame - second.frame || Number(second.turn) - Number(first.turn));
  return steps.reduce<EventPlan[]>((plans, step) => {
    const last = plans.at(-1);
    plans.push(step.plan({ state: last?.after ?? base, flights: last?.flights ?? [] }));
    return plans;
  }, []);
}

/** The run replayed again with the entrances its first replay found, when it has any (A1). */
function withEntrances(base: StageState, track: Omit<StageTrack, 'frame'>, posed: Replay): Readonly<{ replay: Replay; plans: EventPlan[] }> {
  const first = replayed(base, track.events, posed);
  const entrances = entrancesOf(first.at(-1)?.flights ?? []);
  if (entrances.size === 0) return { replay: posed, plans: first };
  const replay = { ...posed, entrances };
  return { replay, plans: replayed(base, track.events, replay) };
}

/**
 * Planned with the posed hands and the run's entrances (a character waiting for its entrance is off screen), then again
 * with the pointing that run found over them (a pointing hand is another hand), then with its contacts; a run where nobody
 * points or touches is planned once.
 */
function plannedRun(base: StageState, track: Omit<StageTrack, 'frame'>, context: StageContext): Readonly<{ replay: Replay; plans: EventPlan[] }> {
  const scene = { scene: base.toScene(), aspect: context.aspect };
  const { replay: entered, plans: first } = withEntrances(base, track, { context, base: scene, postures: Postures.of(track.poses) });
  const pointing = first.flatMap((plan) => plan.pointing ?? []);
  if (pointing.length === 0) return withContacts(base, track, { replay: entered, plans: first });
  const replay = { ...entered, postures: entered.postures.withPointing(pointing) };
  return withContacts(base, track, { replay, plans: replayed(base, track.events, replay) });
}

/** The run planned again with the contacts it found (an actor turned toward its target, its arm reaching), when it has any. */
function withContacts(base: StageState, track: Omit<StageTrack, 'frame'>, run: Readonly<{ replay: Replay; plans: EventPlan[] }>): Readonly<{ replay: Replay; plans: EventPlan[] }> {
  const found = run.plans.flatMap((plan) => plan.contacts ?? []);
  if (found.length === 0) return run;
  const replay = { ...run.replay, postures: run.replay.postures.withContacts(runWindows(run.plans, track.ends, run.plans.at(-1)?.flights ?? [])) };
  return { replay, plans: replayed(base, track.events, replay) };
}

function timelineOf(track: Omit<StageTrack, 'frame'>, context: StageContext): Timeline {
  const base = StageState.of(track.base, context.aspect);
  const { replay, plans } = plannedRun(base, track, context);
  const stages = [replay.base, ...plans.map((plan) => stageOf(plan.after, replay))];
  const changes = plans.map((plan, index) => ({ frame: plan.frame, before: stages[index]!.scene, after: stages[index + 1]!.scene }));
  const flights = [...(plans.at(-1)?.flights ?? [])].sort((first, second) => first.move.start - second.move.start);
  const contacts = runWindows(plans, track.ends, plans.at(-1)?.flights ?? []);
  return { replay, plans, stages, flights, ramps: rampsOf(replay.base.scene, changes), contacts };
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
    const { replay, ramps } = this.#timeline;
    const { frame, stage, moment } = this.#momentAt(asked);
    const gone = leaving(moment);
    const props = tiltedProps([...(stage.scene.props ?? []).flatMap((prop) => placedProp(moment, moment.where, prop)), ...gone.props], moment, replay.postures);
    const extras = [...(stage.scene.extras ?? []).flatMap((extra) => placedExtra(moment, moment.where, extra)), ...gone.extras];
    const wind = windAt(ramps, frame, replay.context.motion);
    const air = { wind, blowing: blowingAt(ramps, frame), darkness: darknessAt(ramps, frame) };
    const reaches = contactReaches(moment, replay.postures);
    const [fronts, responses] = [frontsOf(this.#timeline.contacts.map((window) => phased(window, frame)), stage, props), responsesAt(this.#timeline.contacts, moment, replay.postures)];
    const front = hugFronts(this.#timeline.contacts);
    return { props, extras, shifts: shiftsOf(replay.base, moment), pointing: pointingAt(replay.postures, frame), reaches, fronts, front, responses, pops: contactPops(this.#timeline.contacts), ...air };
  }

  /** Where each character's feet are at `frame`: on its spot, off screen waiting to walk in, along its move, or where its exit left it. */
  feet(asked: number): ReadonlyMap<string, Point> {
    const { moment } = this.#momentAt(asked);
    return new Map([...moment.feet].map(([character, { feet }]) => [character, feet]));
  }

  /** Every move of the run, in the order they start (one a later move of the same line superseded is left out). */
  moves(): readonly PlannedMove[] {
    return this.#timeline.flights.map((flight) => flight.move);
  }

  /** Every contact of the run (a touch, each side of a high-five), in the order their events come. */
  contacts(): readonly ContactWindow[] {
    return this.#timeline.contacts;
  }

  #momentAt(asked: number): Readonly<{ frame: number; stage: StageScene; moment: Moment }> {
    const frame = Number.isNaN(asked) ? 0 : Math.min(Number.MAX_SAFE_INTEGER, Math.max(Number.MIN_SAFE_INTEGER, asked));
    const { replay, plans, stages, flights, ramps } = this.#timeline;
    const stage = stages[plans.filter((plan) => plan.frame <= frame).length]!;
    return { frame, stage, moment: momentOf({ flights, stage, frame, replay, ramps }) };
  }
}
