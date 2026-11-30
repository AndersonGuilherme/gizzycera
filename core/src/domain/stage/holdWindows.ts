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

/**
 * A hold of hands lasts until the first event after it that leaves the pair's hands free (a release, a hug with someone
 * else), or the run's last end; a pair already holding hands before the event plans no second hold.
 */
function heldPlan(plan: ContactPlan, plans: readonly Replayed[], index: number): ContactPlan[] {
  if (plan.kind !== 'hold-hands') return [plan];
  if (bonded(plans[index - 1]?.after, plan)) return [];
  const freed = plans.slice(index + 1).find((later) => !bonded(later.after, plan));
  return [{ ...plan, until: freed?.frame ?? Number.POSITIVE_INFINITY }];
}

// The moves a character walks while holding hands (it turns to face the way it goes).
const WALKS: ReadonlySet<PathKind> = new Set(['points', 'enter-left', 'enter-right', 'exit-left', 'exit-right']);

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
  const planned = plans.flatMap((plan, index) => (plan.contacts ?? []).flatMap((contact) => heldPlan(contact, plans, index)));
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
