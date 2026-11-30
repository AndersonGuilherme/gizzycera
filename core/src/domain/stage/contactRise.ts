import type { ArmSide } from '../character/BodyAnchors.ts';
import { ELEMENT_MOTION_LIMITS } from '../safety/ElementMotion.ts';
import type { Point } from '../script/SceneElements.ts';
import { REACH_FRAMES } from './contactMotion.ts';
import { FPS } from './stageFlight.ts';
import type { Moment } from './stageLayout.ts';
import type { Posture } from './Postures.ts';

// The drawn hand's fastest step over its average one: the ease's glide, and the joints easing out of the pose at the
// same pace (the hand lags, then catches up; about 1.9 measured on the rigs).
const PEAK = 2;

/** The travel cap in px per frame for the run's motion mode (W5). */
function capOf(moment: Moment): number {
  const share = moment.where.context.motion === 'gentle' ? ELEMENT_MOTION_LIMITS.gentleShare : 1;
  return (ELEMENT_MOTION_LIMITS.travelPerSecond * share * moment.where.context.aspect.width()) / FPS;
}

/** The point brought back along its line to `from` to `length` from it (none farther: an arm clamps there). */
export function within(point: Point, from: Point, length: number): Point {
  const away = Math.hypot(point.x - from.x, point.y - from.y);
  if (away <= length) return point;
  return { x: from.x + ((point.x - from.x) * length) / away, y: from.y + ((point.y - from.y) * length) / away };
}

/**
 * A reach as planned: who, with which arm, facing where, standing where, and where its hand goes (px). `tip`: a held
 * prop's tip travels too, from its upright `offset` off the pose's hand to the anchor `at`, while the prop tilts. `peak`:
 * the drawn hand's fastest step over its average one, when the way is known to swing more than `PEAK` allows for.
 */
type Rising = Readonly<{ actor: string; arm: ArmSide; side: -1 | 1; stand: Point; target: Point; tip?: Readonly<{ offset: Point; at: Point }>; peak?: number }>;

const spanOf = (moment: Moment, rising: Rising, posture: Posture) => moment.where.context.bodyOf?.(rising.actor, posture)?.arms?.[rising.arm];

/** The actor's pose hand and shoulder (px) and its arm's length, as they will be where it stands. */
function armAt(moment: Moment, rising: Rising): Readonly<{ hand: Point; shoulder: Point; length: number }> | undefined {
  const { context, shiftOf } = moment.where;
  const posture = { pose: moment.where.poseOf(rising.actor), side: rising.side };
  const [feet, hand, span] = [moment.feet.get(rising.actor)?.feet, context.anchorOf(rising.actor, 'hand', posture), spanOf(moment, rising, posture)];
  if (feet === undefined || hand === undefined || span === undefined) return undefined;
  const [dx, dy] = [rising.stand.x - feet.x + shiftOf(rising.actor).x, rising.stand.y - feet.y + shiftOf(rising.actor).y];
  return { hand: { x: hand.x + dx, y: hand.y + dy }, shoulder: { x: span.shoulder.x + dx, y: span.shoulder.y + dy }, length: span.length };
}

/**
 * How many frames the hand takes to ease from its pose onto the target once the actor stands there: `REACH_SECONDS`,
 * or longer when that way (or the way of the tip of the prop it holds) is too long for the W5 travel cap.
 */
export function riseOf(moment: Moment, rising: Rising): number {
  const arm = armAt(moment, rising);
  if (arm === undefined) return REACH_FRAMES;
  const aim = within(rising.target, arm.shoulder, arm.length);
  const way = Math.max(Math.hypot(aim.x - arm.hand.x, aim.y - arm.hand.y), tipWay(arm.hand, rising.tip));
  return riseFor(moment, way, rising.peak);
}

/** The frames a hand takes to ease along a `way` (px) under the W5 travel cap: `REACH_SECONDS` at least. */
export const riseFor = (moment: Moment, way: number, peak = PEAK): number => Math.max(REACH_FRAMES, Math.ceil((way * peak) / capOf(moment)));

/** How far a held prop's tip goes (px): from upright over the pose's hand to the anchor; none without a tip. */
function tipWay(hand: Point, tip: Rising['tip']): number {
  if (tip === undefined) return 0;
  return Math.hypot(tip.at.x - (hand.x + tip.offset.x), tip.at.y - (hand.y + tip.offset.y));
}
