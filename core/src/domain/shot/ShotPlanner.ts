import { Fps } from '../values/Time.ts';
import { CONTACT_LEAD, intoContact } from './contactCuts.ts';
import type { CutPoint } from './CutPoints.ts';
import type { PacePreset } from './Pacing.ts';
import type { CutContext, PlannedShot, ShotFocus, ShotInput, ShotRun } from './ShotInput.ts';
import { cutContextOf, type Cut, type PlanState } from './shotContext.ts';
import { firstAt, fixedCutsOf, latestAt } from './fixedCuts.ts';
import { chooseShot, sameShot } from './shotRules.ts';

const FPS = Fps.DEFAULT.value();
const LINE_START_BONUS = 12;
const GAP_BONUS_CAP = 6;
/** Without a pace, fixed cuts still keep the shortest shot of any pace apart (1.2 s). */
const CALM_MIN = Math.round(1.2 * FPS);

type Pace = Readonly<{ min: number; target: number; max: number }>;
type Span = Readonly<{ run: ShotRun; points: readonly CutPoint[]; contacts: readonly ShotFocus[]; pace: Pace }>;
/** The last cut, and the latest frame a new cut may take (`min` before the next fixed cut and the run end). */
type Reach = Readonly<{ last: number; limit: number }>;

const paceOf = (preset: PacePreset): Pace => ({ min: Math.round(preset.min * FPS), target: Math.round(preset.target * FPS), max: Math.round(preset.max * FPS) });

const insideContact = (span: Span, frame: number): boolean => span.contacts.some((focus) => focus.from - CONTACT_LEAD < frame && frame < focus.to);

const scoreOf = (point: CutPoint, aim: number): number =>
  Math.abs(point.frame - aim) - (point.lineStart ? LINE_START_BONUS : 0) - Math.min(point.gap, GAP_BONUS_CAP);

/** The point of the window `[last + min, min(last + max, limit)]` closest to the target, favouring line starts and pauses. */
const best = (span: Span, reach: Reach): number | undefined => {
  const aim = reach.last + span.pace.target;
  const high = Math.min(reach.last + span.pace.max, reach.limit);
  const window = span.points.slice(firstAt(span.points, reach.last + span.pace.min), firstAt(span.points, high + 1));
  const free = window.filter((point) => !insideContact(span, point.frame));
  return free.reduce<CutPoint | undefined>((chosen, point) => (chosen && scoreOf(chosen, aim) <= scoreOf(point, aim) ? chosen : point), undefined)?.frame;
};

/** With an empty window: the first free point after `last + max`, if it is still within the limit. */
const overdue = (span: Span, reach: Reach): number | undefined => {
  let index = firstAt(span.points, reach.last + span.pace.max + 1);
  while (index < span.points.length && insideContact(span, span.points[index].frame)) index += 1;
  const point = span.points[index];
  return point && point.frame <= reach.limit ? point.frame : undefined;
};

/**
 * A contact starting after `last + min` and before the next cut could follow pulls the cut to the latest safe point
 * at least 6 frames before it, within `max` of the last cut.
 */
const pulled = (span: Span, reach: Reach, pick: number): number => {
  const earliest = reach.last + span.pace.min;
  const lead = span.contacts.find((focus) => focus.from > earliest && focus.from < pick + span.pace.min);
  if (!lead) return pick;
  const before = latestAt(span.points, Math.min(lead.from - CONTACT_LEAD, reach.last + span.pace.max, reach.limit));
  return before && before.frame >= earliest ? before.frame : pick;
};

const nextCut = (span: Span, reach: Reach): number | undefined => {
  const pick = best(span, reach) ?? overdue(span, reach);
  return pick === undefined ? undefined : pulled(span, reach, pick);
};

/** The automatic cuts after the fixed cut `from`, before the next fixed cut `end`. */
const autoCuts = (span: Span, from: number, end: number): Cut[] => {
  const cuts: Cut[] = [];
  const limit = Math.min(end, span.run.to) - span.pace.min;
  for (let frame = nextCut(span, { last: from, limit }); frame !== undefined; frame = nextCut(span, { last: frame, limit })) cuts.push({ frame, named: false });
  return cuts;
};

const contactsOf = (input: ShotInput): ShotFocus[] => input.focuses.filter((focus) => focus.kind === 'contact');

/** Every cut of a run, in frame order, with the `extra` cuts asked into contacts. */
const cutsOf = (run: ShotRun, input: ShotInput, extra: readonly Cut[]): Cut[] => {
  if (run.blocked) return [{ frame: run.from, named: false }];
  const pace = input.preset && paceOf(input.preset);
  const fixed = fixedCutsOf({ run, points: input.points, min: pace?.min ?? CALM_MIN, extra }, input, pace !== undefined);
  if (!pace) return fixed;
  const span: Span = { run, points: input.points, contacts: contactsOf(input), pace };
  return fixed.flatMap((cut, index) => [cut, ...autoCuts(span, cut.frame, fixed[index + 1]?.frame ?? run.to)]);
};

/** A shot equal to the previous one merges into it, passing its name on. */
const merged = (plan: PlanState, shot: PlannedShot): void => {
  if (shot.named) plan.shots[plan.shots.length - 1] = { ...plan.shots[plan.shots.length - 1], named: true };
};

const keep = (plan: PlanState, shot: PlannedShot | undefined, context: CutContext): void => {
  if (!shot) return;
  if (sameShot(shot, context.previous)) return merged(plan, shot);
  plan.shots.push(shot);
  if (shot.type === 'insert') context.focuses.filter((focus) => focus.kind === 'prop' && focus.who[0] === shot.who[0]).forEach((focus) => plan.inserted.add(focus));
};

/** The plan with the run's shots added after its shots so far (`plan` itself is left as it was). */
const withRun = (plan: PlanState, run: ShotRun, extra: readonly Cut[]): PlanState => {
  const trial: PlanState = { input: plan.input, shots: [...plan.shots], inserted: new Set(plan.inserted) };
  const cuts = cutsOf(run, plan.input, extra);
  cuts.forEach((cut, index) => {
    const previous = trial.shots.length > plan.shots.length ? trial.shots.at(-1) : undefined;
    const context = cutContextOf(trial, { run, cut, to: cuts[index + 1]?.frame ?? run.to, previous });
    keep(trial, chooseShot(context, plan.input.present), context);
  });
  return trial;
};

/** The run planned, then planned again with a cut into each contact its shots starve (paced only), one at a time. */
const plannedRun = (plan: PlanState, run: ShotRun, extra: readonly Cut[]): PlanState => {
  const trial = withRun(plan, run, extra);
  const preset = plan.input.preset;
  if (preset === undefined || run.blocked) return trial;
  const shots = trial.shots.slice(plan.shots.length);
  const into = intoContact({ run, shots, contacts: contactsOf(plan.input), points: plan.input.points, min: paceOf(preset).min, extra });
  return into === undefined ? trial : plannedRun(plan, run, [...extra, into]);
};

/** The shots of a timeline: hard cuts on safe points at the preset's pace, each shot chosen by `SHOT_RULES`. */
export function planShots(input: ShotInput): PlannedShot[] {
  const empty: PlanState = { input, shots: [], inserted: new Set() };
  return input.runs.reduce((plan, run) => plannedRun(plan, run, []), empty).shots;
}
