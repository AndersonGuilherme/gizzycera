import { sided, type ArmSide, type BodyAnchor, type RigBody } from '../character/BodyAnchors.ts';
import { bodyPoint } from '../character/ReachedHand.ts';
import { armLength, REACH_SHARE } from '../character/ReachSolver.ts';
import type { Spot } from '../scenario/Placement.ts';
import type { Stance } from '../scenario/Stance.ts';
import type { Point } from '../script/SceneElements.ts';
import type { ExtraInScene, MoveJson, TouchKind } from '../script/StageElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { extraIn } from './elementList.ts';
import type { Posture } from './Postures.ts';
import { drawnPoint, type Moment } from './stageLayout.ts';
import { spotOf } from './stagePlaces.ts';

/** Where an arm hangs from (px) and how long it reaches (px). */
export type ArmSpan = Readonly<{ shoulder: Point; length: number }>;
/**
 * A drawn body as another character's hand reaches it, in px at its base spot (an animal: at the spot it is given), in
 * the posture's side: its anchors, its arms (absent: armless), its width and height, and its head's width.
 */
export type FigureBody = Readonly<{
  rig: string; anchor: (name: BodyAnchor) => Point | undefined; arms?: Readonly<Record<ArmSide, ArmSpan>>; width: number; height: number; head: number;
}>;

type Drawing = Readonly<{ rig: string; body: RigBody; stance: Stance }>;

/** A rig body drawn on a spot (its side the posture's), in px. */
export function figureBodyOf(drawing: Drawing, spot: Spot, posture: Posture): FigureBody {
  const { body, stance } = drawing;
  const placed = { ...spot, side: posture.side ?? spot.side };
  const frame = stance.frameFor(placed);
  const anchor = (name: BodyAnchor) => {
    const point = bodyPoint(body, posture, { anchor: name, frame });
    return point && stance.pointFor(placed, point);
  };
  const span = (side: ArmSide): ArmSpan => ({ shoulder: stance.pointFor(placed, body.arms![side].shoulder), length: armLength(body.arms![side]) * frame.unit });
  const arms = body.arms && { arms: { left: span('left'), right: span('right') } };
  return { rig: drawing.rig, anchor, ...arms, width: body.width * frame.unit, height: placed.height, head: stance.headBoxFor(placed).width };
}


/**
 * Where a touch lands when the script names no anchor: a tickle on the nose, a poke on the belly, a touch on the near
 * shoulder, a pat on the head when the actor reaches it, else on the near shoulder. `reachable` says whether an anchor is
 * in reach; of the two shoulders only the near one is (reaching the far one would cross the target's body).
 */
export function defaultAnchor(kind: TouchKind, reachable: (anchor: BodyAnchor) => boolean): BodyAnchor {
  if (kind === 'tickle') return 'nose';
  if (kind === 'poke') return 'belly';
  if (kind === 'pat' && reachable('head-top')) return 'head-top';
  return reachable('shoulder-left') ? 'shoulder-left' : 'shoulder-right';
}

/** The shoulder nearer a point (in px), of a body's two. */
export function nearShoulder(body: FigureBody, from: Point): BodyAnchor {
  const distance = (side: ArmSide) => Math.abs((body.anchor(sided('shoulder', side))?.x ?? Number.POSITIVE_INFINITY) - from.x);
  return distance('left') <= distance('right') ? 'shoulder-left' : 'shoulder-right';
}

type Found = Readonly<{ body: FigureBody; shift: Point }>;

function animalBody(moment: Moment, target: string, extra: ExtraInScene): Found | undefined {
  const { context } = moment.where;
  const facts = context.facts.animal(extra.animal);
  const spot = { ...ElementPlacement.extraSpot(extra, target, context.aspect), ...drawnPoint(moment, target) };
  const body = facts && context.animalBodyOf?.(facts, spot);
  return body && { body, shift: { x: 0, y: 0 } };
}

/** A target's body as drawn now: a character's (on its base spot, then shifted where it is), or an animal's on its spot. */
export function targetBody(moment: Moment, target: string, posture: Posture): Found | undefined {
  const extra = extraIn(moment.where.stage.scene, target);
  if (extra !== undefined) return animalBody(moment, target, extra);
  const body = moment.where.context.bodyOf?.(target, posture);
  return body && { body, shift: moment.where.shiftOf(target) };
}

/** A target's anchor as drawn now, in px. */
export function targetPoint(moment: Moment, target: Readonly<{ id: string; anchor: BodyAnchor; posture: Posture }>): Point | undefined {
  const found = targetBody(moment, target.id, target.posture);
  const point = found?.body.anchor(target.anchor);
  return point && found && { x: point.x + found.shift.x, y: point.y + found.shift.y };
}

type ActorArm = Readonly<{ shoulder: Point; reach: number }>;

const spanOf = (moment: Moment, actor: Readonly<{ id: string; arm: ArmSide; side: -1 | 1 }>): ArmSpan | undefined =>
  moment.where.context.bodyOf?.(actor.id, { pose: moment.where.postureOf(actor.id).pose, side: actor.side })?.arms?.[actor.arm];

/** The actor's arm as drawn now, facing `side`: its shoulder from the feet (px) and how far it reaches (px, inside 85 %). */
export function actorArm(moment: Moment, actor: Readonly<{ id: string; arm: ArmSide; side: -1 | 1 }>): ActorArm | undefined {
  const span = spanOf(moment, actor);
  if (span === undefined || !moment.feet.has(actor.id)) return undefined;
  const [feet, shift] = [moment.feet.get(actor.id)!.feet, moment.where.shiftOf(actor.id)];
  return { shoulder: { x: span.shoulder.x - (feet.x - shift.x), y: span.shoulder.y - (feet.y - shift.y) }, reach: REACH_SHARE * span.length };
}

/** Whether a point (px) is within reach vertically of an actor's shoulder: walking along the ground cannot fix that. */
export function reachesHeight(arm: ActorArm, feet: Point, point: Point): boolean {
  return Math.abs(point.y - (feet.y + arm.shoulder.y)) <= arm.reach;
}

type Approach = Readonly<{ by: string; target: Point; arm: ArmSide }>;

/** The way to face from one point to another (`own` when straight above or below). */
export const sideToward = (from: Point, to: Point, own: -1 | 1): -1 | 1 => (Math.sign(to.x - from.x) || own) as -1 | 1;

/** Where the feet go (x) for the shoulder to sit `reach` from the target, never past it; none when the target is in reach. */
function reachingX(feet: Point, target: Point, arm: ActorArm): number | undefined {
  const shoulder = { x: feet.x + arm.shoulder.x, y: feet.y + arm.shoulder.y };
  const rise = target.y - shoulder.y;
  if (Math.hypot(target.x - shoulder.x, rise) <= arm.reach || Math.abs(rise) > arm.reach) return undefined;
  const side = Math.sign(target.x - feet.x) || 1;
  const x = target.x - side * Math.sqrt(arm.reach ** 2 - rise ** 2) - arm.shoulder.x;
  return side * (x - target.x) > 0 ? target.x : x;
}

/** The way an actor faces to touch a point: toward it (straight above or below: its own way). */
export function facing(moment: Moment, actor: string, point: Point): -1 | 1 {
  const feet = moment.feet.get(actor)?.feet ?? point;
  return sideToward(feet, point, spotOf(moment.where.cast, actor)?.side ?? 1);
}

/**
 * The walk that brings the actor's arm in reach of the target (px): along x at its own ground, facing it, so the target
 * sits at `REACH_SHARE` of the arm from the shoulder. No `duration`: the engine's safe pace applies. None when the actor
 * is already in reach, or the target is too high or low for any walk (the arm then clamps; the check reports it).
 */
export function approachMove(touch: Approach, moment: Moment): MoveJson | undefined {
  const feet = moment.feet.get(touch.by)?.feet ?? touch.target;
  const arm = actorArm(moment, { id: touch.by, arm: touch.arm, side: facing(moment, touch.by, touch.target) });
  const x = arm && reachingX(feet, touch.target, arm);
  return x === undefined ? undefined : { who: touch.by, path: 'points', points: [ElementPlacement.placeOf({ x, y: feet.y }, moment.where.context.aspect)] };
}
