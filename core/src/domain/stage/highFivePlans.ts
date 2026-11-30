import type { Point } from '../script/SceneElements.ts';
import type { MoveJson, PairJson } from '../script/StageElements.ts';
import { sideToward } from './contactApproach.ts';
import { movedBody, type FigureBody } from './contactBodies.ts';
import { meetingPoint, pairAdvance } from './contactPairs.ts';
import type { ContactWays } from './contactPlans.ts';
import { targetBody } from './contactReach.ts';
import { riseOf } from './contactRise.ts';
import type { ContactPlan } from './contactWindows.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { momentAt, type Link } from './flightLinks.ts';
import { FPS } from './stageFlight.ts';
import type { Moment } from './stageLayout.ts';
import { spotOf } from './stagePlaces.ts';

// A high-five is one shot of 0.8 s from the arrival to the ease back: the hands rise (0.4 s, longer when the W5 cap asks
// for it), then stay together for the rest, never under 4 frames (0.13 s).
const ONE_SHOT_FRAMES = 0.8 * FPS;
const LEAST_HOLD = 4;
const holdAfter = (rise: number): number => Math.max(LEAST_HOLD, ONE_SHOT_FRAMES - rise);
const ARM = 'right';
// A hand swung from the hip to above the shoulder turns the whole arm over: its fastest drawn step is about 2.4 times its
// average (measured on the Gizzy and lia-style rigs), more than a reach across allows for.
const SWING_PEAK = 2.5;

/** One of the pair as the event starts: its feet, the way it faces (toward the other) and its body there (px). */
export type Partner = Readonly<{ id: string; feet: Point; side: -1 | 1; body: FigureBody }>;

/** The way `id` faces to meet someone at `other` (straight above or below: its own way). */
const sideOf = (moment: Moment, id: string, ways: Readonly<{ feet: Point; other: Point }>): -1 | 1 =>
  sideToward(ways.feet, ways.other, spotOf(moment.where.cast, id)?.side ?? 1);

function partnerOf(moment: Moment, id: string, other: Point | undefined): Partner | undefined {
  const feet = moment.feet.get(id)?.feet;
  if (feet === undefined || other === undefined) return undefined;
  const side = sideOf(moment, id, { feet, other });
  const found = targetBody(moment, id, { pose: moment.where.poseOf(id), side });
  return found?.body.arms === undefined ? undefined : { id, feet, side, body: movedBody(found.body, found.shift) };
}

/** The pair as the event starts, both armed and drawn; none otherwise. */
export function partnersOf(moment: Moment, [first, second]: PairJson['between']): readonly [Partner, Partner] | undefined {
  const [one, other] = [partnerOf(moment, first, moment.feet.get(second)?.feet), partnerOf(moment, second, moment.feet.get(first)?.feet)];
  return one === undefined || other === undefined ? undefined : [one, other];
}

/** The walk of `between[0]` toward the other (along x at its own ground), when it has to move half a px or more. */
export function walkOf(moment: Moment, first: Partner, advance: number): MoveJson | undefined {
  if (Math.abs(advance) < 0.5) return undefined;
  const end = ElementPlacement.placeOf({ x: first.feet.x + first.side * advance, y: first.feet.y }, moment.where.context.aspect);
  return { who: first.id, path: 'points', points: [end] };
}

/** When `who` arrives: the end of the walk the event planned for it, or the event itself. */
export function arrivalOf(link: Link, who: string): number {
  const walk = link.flights.find(({ move }) => move.who === who && move.start === link.frame);
  return walk === undefined ? link.frame : walk.move.start + walk.move.frames;
}

/** The frames both hands rise over: the longer of the two ways to the meeting point (W5), from where each will stand. */
function riseOfPair(moment: Moment, [first, second]: readonly [Partner, Partner], advance: number): number {
  const stand = { x: first.feet.x + first.side * advance, y: first.feet.y };
  const target = meetingPoint(movedBody(first.body, { x: stand.x - first.feet.x, y: 0 }), second.body);
  const rising = (partner: Partner, at: Point) => riseOf(moment, { actor: partner.id, arm: ARM, side: partner.side, stand: at, target, peak: SWING_PEAK });
  return Math.max(rising(first, stand), rising(second, second.feet));
}

const accepted = (link: Link, pair: PairJson): boolean => link.state.apply({ highFive: pair }).problems().length === link.state.problems().length;

/**
 * A line's high-five, after its moves and its touch: `between[0]` walks until the meeting point is in reach of both
 * (never so near a head covers a face), both face each other and reach it with the facing hand, open. One window each,
 * `between[0]`'s first; both peak together. A high-five the stage rejects, or between bodies it cannot reach with, plans nothing.
 */
export function highFivePlan<Planned extends Link>(link: Planned, pair: PairJson | undefined, ways: ContactWays<Planned>): Readonly<{ link: Planned; contacts: ContactPlan[] }> {
  if (pair === undefined || !accepted(link, pair)) return { link, contacts: [] };
  const moment = momentAt(link, ways.replay);
  const partners = partnersOf(moment, pair.between);
  if (partners === undefined) return { link, contacts: [] };
  const advance = pairAdvance(partners[0].body, partners[1].body, partners[0].side);
  const move = walkOf(moment, partners[0], advance);
  const walked = move === undefined ? link : ways.walk(link, move);
  const rise = riseOfPair(moment, partners, advance);
  const timing = { frame: link.frame, arrival: arrivalOf(walked, partners[0].id), rise, hold: holdAfter(rise) };
  const plan = (actor: Partner, target: Partner): ContactPlan =>
    ({ kind: 'high-five', actor: actor.id, target: target.id, anchor: 'hand-right', arm: ARM, side: actor.side, ...timing, ...(pair.pop === true && { pop: true }) });
  return { link: walked, contacts: [plan(partners[0], partners[1]), plan(partners[1], partners[0])] };
}
