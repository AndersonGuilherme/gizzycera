import { sided, type ArmSide, type BodyAnchor } from '../character/BodyAnchors.ts';
import { REACH_SHARE } from '../character/ReachSolver.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { ArmSpan, FigureBody } from './contactBodies.ts';
import type { Point } from '../script/SceneElements.ts';
import type { ExtraInScene, MoveJson, TouchKind } from '../script/StageElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { extraIn } from './elementList.ts';
import type { Posture } from './Postures.ts';
import { drawnPoint, type Moment } from './stageLayout.ts';
import { spotOf } from './stagePlaces.ts';

export type { ArmSpan, FigureBody } from './contactBodies.ts';
export { figureBodyOf } from './contactBodies.ts';

type Reachable = (anchor: BodyAnchor) => boolean;
const nearOne = (reachable: Reachable): BodyAnchor => (reachable('shoulder-left') ? 'shoulder-left' : 'shoulder-right');
const DEFAULTS: Readonly<Record<TouchKind, (reachable: Reachable, holding: boolean) => BodyAnchor>> = {
  tickle: (_reachable, holding) => (holding ? 'nose' : 'belly'),
  poke: () => 'belly',
  touch: nearOne,
  pat: (reachable) => (reachable('head-top') ? 'head-top' : nearOne(reachable)),
};

/**
 * Where a touch lands when the script names no anchor: a tickle on the nose with a held prop (a flower's tip), on the
 * tummy with the bare hand (a hand on the nose would bring the heads over the faces); a poke on the belly, a touch on
 * the near shoulder, a pat on the head when the actor reaches it, else on the near shoulder. `reachable` says whether an
 * anchor is in reach; of the two shoulders only the near one is (reaching the far one would cross the target's body).
 */
export function defaultAnchor(kind: TouchKind, reachable: Reachable, holding = false): BodyAnchor {
  return DEFAULTS[kind](reachable, holding);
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

/** The touch to walk into reach of: the target point (px) and, to keep clear of, the target's face as drawn now (px). */
type Approach = Readonly<{ by: string; target: Point; arm: ArmSide; face?: Rectangle }>;

/** The way to face from one point to another (`own` when straight above or below). */
export const sideToward = (from: Point, to: Point, own: -1 | 1): -1 | 1 => (Math.sign(to.x - from.x) || own) as -1 | 1;

/** Where the feet go (x) for the shoulder to sit `reach` from the target, never past it; none when it is in reach or out of reach vertically. */
function reachingX(feet: Point, target: Point, arm: ActorArm): number | undefined {
  const shoulder = { x: feet.x + arm.shoulder.x, y: feet.y + arm.shoulder.y };
  const rise = target.y - shoulder.y;
  if (Math.hypot(target.x - shoulder.x, rise) <= arm.reach || Math.abs(rise) > arm.reach) return undefined;
  const side = Math.sign(target.x - feet.x) || 1;
  const x = target.x - side * Math.sqrt(arm.reach ** 2 - rise ** 2) - arm.shoulder.x;
  return side * (x - target.x) > 0 ? target.x : x;
}

/** The nearest the feet may come (x) for the actor's head box to keep off the target's face, facing `side`. */
function clearX(face: Rectangle, head: Readonly<{ left: number; right: number }>, side: -1 | 1): number {
  return side > 0 ? face.x - head.right : face.x + face.width - head.left;
}

/** The actor's head box from its feet (px), facing `side`. */
function headOf(moment: Moment, actor: Readonly<{ id: string; side: -1 | 1 }>): Readonly<{ left: number; right: number }> | undefined {
  const body = moment.where.context.bodyOf?.(actor.id, { pose: moment.where.postureOf(actor.id).pose, side: actor.side });
  const base = body && moment.feet.get(actor.id)!.feet.x - moment.where.shiftOf(actor.id).x;
  return body && base !== undefined ? { left: body.headBox.x - base, right: body.headBox.x + body.headBox.width - base } : undefined;
}

/** The stand point (x): in reach when it can be, but never so near that the actor's head covers the target's face. */
function standX(moment: Moment, touch: Approach, feet: Point): number | undefined {
  const side = facing(moment, touch.by, touch.target);
  const arm = actorArm(moment, { id: touch.by, arm: touch.arm, side });
  if (arm === undefined) return undefined;
  const wanted = reachingX(feet, touch.target, arm) ?? feet.x;
  const head = touch.face && headOf(moment, { id: touch.by, side });
  const limit = head === undefined ? wanted : clearX(touch.face!, head, side);
  return side > 0 ? Math.min(wanted, limit) : Math.max(wanted, limit);
}

/** The way an actor faces to touch a point: toward it (straight above or below: its own way). */
export function facing(moment: Moment, actor: string, point: Point): -1 | 1 {
  const feet = moment.feet.get(actor)?.feet ?? point;
  return sideToward(feet, point, spotOf(moment.where.cast, actor)?.side ?? 1);
}

// A stand point closer than this (px) to the feet is where they already are.
const STAYS = 0.5;

/**
 * The walk that brings the actor's arm in reach of the target (px): along x at its own ground, facing it, so the target
 * sits at `REACH_SHARE` of the arm from the shoulder, but never so near that its head covers the target's face (then the
 * arm clamps; the check reports it). No `duration`: the engine's safe pace applies. None when the actor already stands
 * there, or (out of reach vertically) has nowhere better to go.
 */
export function approachMove(touch: Approach, moment: Moment): MoveJson | undefined {
  const feet = moment.feet.get(touch.by)?.feet;
  const x = feet && standX(moment, touch, feet);
  if (feet === undefined || x === undefined || Math.abs(x - feet.x) < STAYS) return undefined;
  return { who: touch.by, path: 'points', points: [ElementPlacement.placeOf({ x, y: feet.y }, moment.where.context.aspect)] };
}
