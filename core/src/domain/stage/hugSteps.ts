import { touchingDistance } from '../character/HugPoses.ts';
import { REACH_FRAMES } from './contactMotion.ts';
import type { ContactWindow } from './contactWindows.ts';
import { momentAt } from './flightLinks.ts';
import { partnersOf, walkOf } from './highFivePlans.ts';
import { FPS, type Replay } from './stageFlight.ts';
import { eventPlan, type EventPlan } from './stageMoves.ts';
import type { Replayed } from './stageTurns.ts';


/** A step of the run's replay at its own frame. */
export type HugStep = Readonly<{ frame: number; plan: (before: Replayed) => EventPlan }>;

/**
 * At a hug's end the front one steps back, as a walk of its own, to where the two heads just touch, while both ease
 * apart; nothing to do when it already stands that far (or either one is gone).
 */
function steppedBack(window: ContactWindow, before: Replayed, replay: Replay): EventPlan {
  const link = { frame: window.end, state: before.state, flights: before.flights };
  const moment = momentAt(link, replay);
  const partners = partnersOf(moment, [window.actor, window.target]);
  const [front, back] = partners ?? [];
  const move = front && back && walkOf(moment, front, Math.min(0, Math.abs(back.feet.x - front.feet.x) - touchingDistance(front.body, back.body)));
  // The step back takes as long as the arms take to ease apart.
  const moves = move === undefined ? [] : [{ ...move, duration: (window.rise ?? REACH_FRAMES) / FPS }];
  return eventPlan({ frame: window.end, changes: { moves } }, before, replay);
}

/** The steps back of the run's hugs (the front ones'), each at its hug's end. */
export function hugSteps(windows: readonly ContactWindow[], replay: Replay): HugStep[] {
  const fronts = windows.filter(({ hug, end }) => hug?.inFront === true && Number.isFinite(end));
  return fronts.map((window) => ({ frame: window.end, plan: (before) => steppedBack(window, before, replay) }));
}
