import { hugDistance, hugPoseOf, type HugArms, type HugPose } from '../character/HugPoses.ts';
import type { MoveJson, PairJson } from '../script/StageElements.ts';
import type { FigureBody } from './contactBodies.ts';
import type { ContactWays } from './contactPlans.ts';
import type { ContactPlan } from './contactWindows.ts';
import { momentAt, type Link } from './flightLinks.ts';
import { holdsPair } from './handHolds.ts';
import { arrivalOf, partnersOf, walkOf, type Partner } from './highFivePlans.ts';
import { looseWalk } from './holdHandsPlans.ts';
import { hugRiseOf } from './hugRise.ts';

const accepted = (link: Link, pair: PairJson): boolean => link.state.apply({ hug: pair }).problems().length === link.state.problems().length;

/** The walk in, added to the line (a pair holding each other's hands walks it with the hands free, then holds them again). */
function walkedIn<Planned extends Link>(link: Planned, step: Readonly<{ pair: PairJson; move?: MoveJson }>, ways: ContactWays<Planned>): Planned {
  if (step.move === undefined) return link;
  const holding = link.state.bonds().some((bond) => holdsPair(bond, step.pair.between));
  return holding ? looseWalk(link, { pair: step.pair, move: step.move }, ways) : ways.walk(link, step.move);
}

/**
 * How far `front` may come toward `back` (px) before its head (with what is drawn over it: the hair's cap, headwear)
 * lies over the back one's face (W2): the front one is drawn over the other, except what it draws behind its head (a
 * ponytail), which goes behind the other; a see-through one draws it whole (its whole head, hair too, is kept off).
 * The back one's head and hair stay behind the front one.
 */
function faceWay(front: Partner, back: Partner, pose: HugPose): number {
  const [head, face] = [front.body.seeThrough === true ? front.body.fullHead : front.body.headBox, back.body.face];
  if (face === undefined) return Number.POSITIVE_INFINITY;
  const apart = front.side > 0 ? face.x - (head.x + head.width) : head.x - (face.x + face.width);
  return apart - tiltedIn(front.body, pose.front) - tiltedIn(back.body, pose.back);
}

/** How far (px) a head tilted toward the other comes in at the eyes: they sit about a skull's half height above the neck. */
const tiltedIn = (body: FigureBody, arms: HugArms): number => (body.skull.height / 2) * Math.sin((Math.abs(arms.headTilt) * Math.PI) / 180);

/**
 * How far `front` walks toward `back` (px; negative: back) for their centres to stand `hugDistance` apart, but never so
 * near that its head covers the back one's face, the two heads tilted toward each other.
 */
const hugAdvance = (front: Partner, back: Partner, pose: HugPose): number =>
  Math.min(Math.abs(back.feet.x - front.feet.x) - hugDistance(front.body, back.body), faceWay(front, back, pose));

/**
 * A line's hug, after its moves, touch, high-five and holding hands: `between[0]` (the front one) walks in until the
 * centres stand `hugDistance` apart (farther when its head would cover the other's face), both face each other and take their side of the pairing's authored pose (both
 * arms, the head tilted toward the other) until the line's end. One window each, the front one's first. A hug the stage
 * rejects, or with someone the pairings have no pose for (an animal, an armless body), plans nothing.
 */
export function hugPlan<Planned extends Link>(link: Planned, pair: PairJson | undefined, ways: ContactWays<Planned>): Readonly<{ link: Planned; contacts: ContactPlan[] }> {
  if (pair === undefined || !accepted(link, pair)) return { link, contacts: [] };
  const moment = momentAt(link, ways.replay);
  const partners = partnersOf(moment, pair.between);
  const pose = partners && hugPoseOf(partners[0].body.rig, partners[1].body.rig);
  if (partners === undefined || pose === undefined) return { link, contacts: [] };
  const [front, back] = partners;
  const walked = walkedIn(link, { pair, move: walkOf(moment, front, hugAdvance(front, back, pose)) }, ways);
  const timing = { frame: link.frame, arrival: arrivalOf(walked, front.id), rise: hugRiseOf(moment, partners, pose) };
  const plan = (actor: Partner, target: Partner, hug: HugArms): ContactPlan =>
    ({ kind: 'hug', actor: actor.id, target: target.id, anchor: 'back', arm: 'right', side: actor.side, hug, ...timing });
  return { link: walked, contacts: [plan(front, back, pose.front), plan(back, front, pose.back)] };
}
