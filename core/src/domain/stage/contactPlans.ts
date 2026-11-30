import type { BodyAnchor } from '../character/BodyAnchors.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { Point } from '../script/SceneElements.ts';
import type { MoveJson, TouchJson } from '../script/StageElements.ts';
import { actorArm, defaultAnchor, nearShoulder, reachesHeight, targetBody, targetPoint, type FigureBody } from './contactReach.ts';
import { approachMove, facing, type Clearance } from './contactApproach.ts';
import type { ContactPlan } from './contactWindows.ts';
import type { Posture } from './Postures.ts';
import type { StageState } from './StageState.ts';
import { stageOf, type Flight, type Replay } from './stageFlight.ts';
import { drawnPoint, momentOf, type Moment } from './stageLayout.ts';
import type { Ramps } from './stageRamps.ts';
import { riseOf } from './contactRise.ts';
import { handFor, tiltToward } from './heldTip.ts';

/** The run replayed up to an event's contacts: its frame, the state and every flight so far. */
type Planned = Readonly<{ frame: number; state: StageState; flights: readonly Flight[] }>;
/** How the event's contacts are planned: the replay, and how a walk is added to the event (as one of the line's moves). */
export type ContactWays<Link extends Planned> = Readonly<{ replay: Replay; walk: (link: Link, move: MoveJson) => Link }>;

const NO_RAMPS: Ramps = { wind: [], lights: [], open: [], lit: [] };
const SHOULDERS: ReadonlySet<BodyAnchor> = new Set(['shoulder-left', 'shoulder-right']);
const ARM = 'right';

const momentAt = (link: Planned, replay: Replay): Moment =>
  momentOf({ flights: link.flights, stage: stageOf(link.state, replay), frame: link.frame, replay, ramps: NO_RAMPS });

type Toucher = Readonly<{ moment: Moment; touch: TouchJson; side: -1 | 1; feet: Point }>;
type Target = Readonly<{ body: FigureBody; posture: Posture; clear: Clearance }>;

/** The anchors an actor reaches by walking: in reach vertically, and of the target's shoulders only the near one. */
function anchorOf(toucher: Toucher, body: Target): BodyAnchor | undefined {
  const { moment, touch, side, feet } = toucher;
  const arm = actorArm(moment, { id: touch.by, arm: ARM, side });
  if (arm === undefined) return undefined;
  const reachable = (anchor: BodyAnchor) => {
    const point = targetPoint(moment, { id: touch.target, anchor, posture: body.posture, kind: touch.kind, from: feet.x });
    const hand = point && handOf(toucher, point);
    const near = !SHOULDERS.has(anchor) || anchor === nearShoulder(body.body, feet);
    return hand !== undefined && near && reachesHeight(arm, feet, hand);
  };
  return touch.at ?? defaultAnchor(touch.kind, reachable, touch.with !== undefined);
}

/** A touch as it starts; `at` is the anchor's point, `point` where the hand goes (with a held prop that has a tip, where it puts the tip on `at`). */
type Start = Readonly<{ toucher: Toucher; anchor: BodyAnchor; point: Point; at: Point; clear: Clearance }>;

/** What the actor keeps clear of, as the target is drawn now: its face, its whole head (it is drawn in front), see-through or not. */
function clearanceOf(body: FigureBody, moved: (box: Rectangle) => Rectangle): Clearance {
  const face = body.face && { face: moved(body.face) };
  return { ...face, head: moved(body.fullHead), ...(body.seeThrough && { seeThrough: true }) };
}

/** The touch as it starts: who faces which way, and the anchor its hand goes to; none without both bodies. */
function toucherOf(moment: Moment, touch: TouchJson, replay: Replay): Start | undefined {
  const [feet, there] = [moment.feet.get(touch.by)?.feet, drawnPoint(moment, touch.target)];
  const posture = replay.postures.at(touch.target, moment.frame);
  const found = targetBody(moment, touch.target, posture);
  if (feet === undefined || there === undefined || found === undefined) return undefined;
  const toucher = { moment, touch, feet, side: facing(moment, touch.by, there) };
  const moved = (box: Rectangle): Rectangle => ({ ...box, x: box.x + found.shift.x, y: box.y + found.shift.y });
  return startOf(toucher, { body: found.body, posture, clear: clearanceOf(found.body, moved) });
}

function startOf(toucher: Toucher, target: Target): Start | undefined {
  const anchor = anchorOf(toucher, target);
  const aiming = { kind: toucher.touch.kind, from: toucher.feet.x };
  const point = anchor && targetPoint(toucher.moment, { id: toucher.touch.target, anchor, posture: target.posture, ...aiming });
  if (anchor === undefined || point === undefined) return undefined;
  return { toucher, anchor, point: handOf(toucher, point), at: point, clear: target.clear };
}

/** Where the hand goes for a touch at `point` (px): with a held prop that has a tip, the tip there, tilted toward it. */
function handOf(toucher: Toucher, point: Point): Point {
  const { moment, touch, side, feet } = toucher;
  const arm = actorArm(moment, { id: touch.by, arm: ARM, side });
  const tilt = arm && tiltToward({ x: feet.x + arm.shoulder.x, y: feet.y + arm.shoulder.y }, point, side);
  return handFor(moment, { with: touch.with, side, tilt }, point);
}

/** When the actor arrives: the end of the walk the event planned for it, or the event itself. */
function arrivalOf(flights: readonly Flight[], who: string, frame: number): number {
  const walk = flights.find(({ move }) => move.who === who && move.start === frame);
  return walk === undefined ? frame : walk.move.start + walk.move.frames;
}

const accepted = (state: StageState, touch: TouchJson): boolean => state.apply({ touch }).problems().length === state.problems().length;

/**
 * A line's touch, after its moves: the actor walks into reach of the target's anchor first when it is too far (a move
 * of the line, so the speed caps and the persisted end apply), and the contact starts on arrival. A touch the stage
 * rejects, or between bodies the stage does not know, plans nothing.
 */
export function contactPlan<Link extends Planned>(link: Link, touch: TouchJson | undefined, ways: ContactWays<Link>): Readonly<{ link: Link; contact?: ContactPlan }> {
  if (touch === undefined || !accepted(link.state, touch)) return { link };
  const start = toucherOf(momentAt(link, ways.replay), touch, ways.replay);
  if (start === undefined) return { link };
  const move = approachMove({ by: touch.by, target: start.point, arm: ARM, clear: start.clear }, start.toucher.moment);
  const walked = move === undefined ? link : ways.walk(link, move);
  const rise = riseOf(start.toucher.moment, { actor: touch.by, arm: ARM, side: start.toucher.side, stand: standOf(start, move), target: start.point, tip: tipOf(start) });
  return { link: walked, contact: contactOf(start, { arrival: arrivalOf(walked.flights, touch.by, link.frame), rise }) };
}

/** The way a held prop's tip goes (its upright offset off the hand, to the anchor); none with the bare hand. */
function tipOf({ toucher: { moment, touch, side }, at }: Start): Readonly<{ offset: Point; at: Point }> | undefined {
  const upright = handFor(moment, { with: touch.with, side }, at);
  return upright.x === at.x && upright.y === at.y ? undefined : { offset: { x: at.x - upright.x, y: at.y - upright.y }, at };
}

/** Where the actor stands for the touch (px): where its walk ends, or where it is. */
function standOf({ toucher }: Start, move: MoveJson | undefined): Point {
  const end = move?.points?.[0];
  return end === undefined ? toucher.feet : { x: end.x * toucher.moment.where.context.aspect.width(), y: toucher.feet.y };
}

function contactOf({ toucher: { touch, side, moment }, anchor }: Start, timing: Readonly<{ arrival: number; rise: number }>): ContactPlan {
  const extras = { ...(touch.with !== undefined && { with: touch.with }), ...(touch.reaction !== undefined && { reaction: touch.reaction }) };
  return { kind: touch.kind, actor: touch.by, target: touch.target, anchor, arm: ARM, side, frame: moment.frame, ...timing, ...extras };
}
