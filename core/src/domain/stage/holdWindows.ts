import type { PathKind } from '../script/StageElements.ts';
import { REACH_FRAMES } from './contactMotion.ts';
import { windowsOf, type ContactPlan, type ContactWindow, type HoldWalk } from './contactWindows.ts';
import { holdsPair, nearArm } from './handHolds.ts';
import type { Flight } from './stageFlight.ts';
import type { StageState } from './StageState.ts';

/** The run replayed up to one of its events: its frame, the state after it and the contacts it planned. */
type Replayed = Readonly<{ frame: number; after: StageState; contacts?: readonly ContactPlan[] }>;

const bonded = (state: StageState | undefined, plan: ContactPlan): boolean =>
  state?.bonds().some((bond) => holdsPair(bond, [plan.actor, plan.target])) ?? false;

// The moves a character walks while holding hands (it turns to face the way it goes), and those that take it off.
const WALKS: ReadonlySet<PathKind> = new Set(['points', 'enter-left', 'enter-right', 'exit-left', 'exit-right']);
const EXITS: ReadonlySet<PathKind> = new Set(['exit-left', 'exit-right']);

/** When the pair lets go at an event: then, or (they leave) once the last of the pair's exits from it is done; no event: never. */
function letGoAt(plan: ContactPlan, frame: number, flights: readonly Flight[]): number {
  const leaving = flights.filter(({ move, spec }) => move.start === frame && [plan.actor, plan.target].includes(move.who) && EXITS.has(spec.path));
  return Math.max(frame, ...leaving.map(({ move }) => move.start + move.frames));
}

type Run = Readonly<{ plans: readonly Replayed[]; flights: readonly Flight[] }>;

/** Whether the hold's event left the pair holding hands, and they were not before it. */
const newlyHeld = (plan: ContactPlan, run: Run, index: number): boolean => !bonded(run.plans[index - 1]?.after, plan) && bonded(run.plans[index]?.after, plan);

/**
 * A hold of hands lasts until the first event after it that leaves the pair's hands free (a release, a hug with someone
 * else, an exit: once they are off), or the run's last end. A hold the stage did not keep (a chain), or of a pair
 * already holding hands before the event, plans nothing.
 */
function heldPlan(plan: ContactPlan, run: Run, index: number): ContactPlan[] {
  if (plan.kind !== 'hold-hands') return [plan];
  if (!newlyHeld(plan, run, index)) return [];
  const freed = run.plans.slice(index + 1).find((later) => !bonded(later.after, plan));
  return [{ ...plan, until: letGoAt(plan, freed?.frame ?? Number.POSITIVE_INFINITY, run.flights) }];
}

/** The walk of a flight, as run frames and the way it goes (straight up or down: toward the partner). */
function walkOf({ move, until }: Flight, toward: -1 | 1): HoldWalk {
  const way = Math.sign(move.path.end().x - move.path.start().x) || toward;
  return { from: move.start, to: Math.min(until ?? Number.POSITIVE_INFINITY, move.start + move.frames), side: way as -1 | 1 };
}

/** A hold of hands with the walks its actor takes while it lasts. */
function withWalks(window: ContactWindow, flights: readonly Flight[]): ContactWindow {
  if (window.kind !== 'hold-hands') return window;
  const last = window.end + (window.rise ?? REACH_FRAMES);
  const walking = flights.filter(({ move, spec }) => move.who === window.actor && WALKS.has(spec.path));
  const walks = walking.map((flight) => walkOf(flight, window.side ?? 1)).filter(({ from, to }) => from < last && to > window.start);
  return walks.length === 0 ? window : { ...window, walks };
}

/** The windows of a run's contacts (its holds of hands lasting until they let go, with their walks), from its replay. */
export function runWindows(plans: readonly Replayed[], ends: readonly number[] | undefined, flights: readonly Flight[]): ContactWindow[] {
  const planned = plans.flatMap((plan, index) => (plan.contacts ?? []).flatMap((contact) => heldPlan(contact, { plans, flights }, index)));
  return windowsOf(planned, ends).map((window) => withWalks(window, flights));
}

/**
 * A contact as it is at `frame`: one holding hands while its actor walks faces the walk, and holds with the arm on its
 * partner's side (the far one when it walks away from the partner); any other, as it is.
 */
export function phased(window: ContactWindow, frame: number): ContactWindow {
  const walk = window.walks?.find(({ from, to }) => from <= frame && frame < to);
  if (walk === undefined || window.side === undefined || walk.side === window.side) return window;
  return { ...window, side: walk.side, arm: nearArm({ x: 0, y: 0 }, { x: window.side, y: 0 }, walk.side) };
}
