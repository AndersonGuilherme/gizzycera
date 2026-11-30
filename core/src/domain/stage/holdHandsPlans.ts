import { sided } from '../character/BodyAnchors.ts';
import type { MoveJson, PairJson } from '../script/StageElements.ts';
import type { FigureBody } from './contactBodies.ts';
import { clearWay, reachingWay } from './contactPairs.ts';
import type { ContactWays } from './contactPlans.ts';
import type { ContactPlan } from './contactWindows.ts';
import type { Link } from './flightLinks.ts';
import { holdPoint, holdsPair, nearArm } from './handHolds.ts';
import { arrivalOf, partnersOf, walkOf, type Partner } from './highFivePlans.ts';
import { momentAt } from './flightLinks.ts';
import type { Moment } from './stageLayout.ts';

/**
 * How far `first` walks toward `second` (px; negative: back) facing `side` for both to reach where they hold hands, but
 * never so near that either whole head covers the other's face.
 */
const holdAdvance = (first: FigureBody, second: FigureBody, side: -1 | 1): number =>
  Math.min(reachingWay(first, second, holdPoint(first, second).y), clearWay(first, second, side));

/**
 * The walk into reach, the pair's hands still free: a walk of one holding hands takes the other along, so the walk to
 * take them is planned before the hands are held, and they are held again after it.
 */
export function looseWalk<Planned extends Link>(link: Planned, step: Readonly<{ pair: PairJson; move: MoveJson }>, ways: ContactWays<Planned>): Planned {
  const walked = ways.walk({ ...link, state: link.state.apply({ release: step.pair.between }) }, step.move);
  return { ...walked, state: walked.state.apply({ holdHands: step.pair }) };
}

/**
 * Whether the line already walks both of the pair (a walk and its copy, or both coming in): they take hands as they go,
 * with no walk to take them. A line that moves only one still walks into reach.
 */
const walkingNow = (link: Link, pair: PairJson): boolean =>
  pair.between.every((id) => link.flights.some(({ move }) => move.start === link.frame && move.who === id));

/** The walk `between[0]` takes to take hands; none when the line already walks both of them. */
function takingWalk(link: Link, at: Readonly<{ pair: PairJson; moment: Moment; partners: readonly [Partner, Partner] }>): MoveJson | undefined {
  const [first, second] = at.partners;
  return walkingNow(link, at.pair) ? undefined : walkOf(at.moment, first, holdAdvance(first.body, second.body, first.side));
}

/** Whether the stage holds the pair's hands after the line's own `holdHands` (not when it was rejected, or forms a chain). */
const accepted = (link: Link, pair: PairJson): boolean => link.state.bonds().some((bond) => holdsPair(bond, pair.between));

/**
 * A line's holding hands, after its moves, touch and high-five: `between[0]` walks until both reach where they hold
 * hands (never so near a head covers a face), both face each other and reach their near hands there, as fists. One
 * window each, `between[0]`'s first; each lasts until the pair lets go. Rejected, or between bodies that cannot reach:
 * nothing.
 */
export function holdHandsPlan<Planned extends Link>(link: Planned, pair: PairJson | undefined, ways: ContactWays<Planned>): Readonly<{ link: Planned; contacts: ContactPlan[] }> {
  if (pair === undefined || !accepted(link, pair)) return { link, contacts: [] };
  const moment = momentAt(link, ways.replay);
  const partners = partnersOf(moment, pair.between);
  if (partners === undefined) return { link, contacts: [] };
  const move = takingWalk(link, { pair, moment, partners });
  const walked = move === undefined ? link : looseWalk(link, { pair, move }, ways);
  // Without a walk to take hands they take them at once, even while the line walks them both (side by side).
  const timing = { frame: link.frame, arrival: move === undefined ? link.frame : arrivalOf(walked, partners[0].id) };
  const plan = (actor: Partner, target: Partner): ContactPlan => {
    const arm = nearArm(actor.feet, target.feet, actor.side);
    return { kind: 'hold-hands', actor: actor.id, target: target.id, anchor: sided('hand', arm), arm, side: actor.side, ...timing };
  };
  return { link: walked, contacts: [plan(partners[0], partners[1]), plan(partners[1], partners[0])] };
}
