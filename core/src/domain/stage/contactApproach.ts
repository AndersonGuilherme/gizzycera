import type { ArmSide } from '../character/BodyAnchors.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { Point } from '../script/SceneElements.ts';
import type { MoveJson } from '../script/StageElements.ts';
import { actorArm, type ActorArm } from './contactReach.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import type { Moment } from './stageLayout.ts';
import { spotOf } from './stagePlaces.ts';

/**
 * What the actor keeps clear of, as the target is drawn now (px): its face (eyes to mouth), its whole head (drawn in
 * front of the actor: fur, hair, ears, headwear), and whether it is see-through (then all the actor's hair counts).
 */
export type Clearance = Readonly<{ face?: Rectangle; head?: Rectangle; seeThrough?: boolean }>;
/**
 * The touch to walk into reach of: the target point (px), and what to keep clear of: the actor's head never lies over
 * the target's face, and the target's head never over the actor's face.
 */
type Approach = Readonly<{ by: string; target: Point; arm: ArmSide; clear?: Clearance }>;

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

/** A box's left and right edges from the feet (px). */
type Span = Readonly<{ left: number; right: number }>;

/** The nearest the feet may come (x) for a box of the actor (`moving`, from its feet) to keep off a box of the target, facing `side`. */
function clearX(fixed: Rectangle, moving: Span, side: -1 | 1): number {
  return side > 0 ? fixed.x - moving.right : fixed.x + fixed.width - moving.left;
}

const spanOfBox = (box: Rectangle, base: number): Span => ({ left: box.x - base, right: box.x + box.width - base });

/**
 * The actor's head and face boxes from its feet (px), facing `side`: its head with what is drawn over it (its hair
 * hanging behind is behind the target too), or (`whole`: the target is see-through) with all its hair.
 */
function boxesOf(moment: Moment, actor: Readonly<{ id: string; side: -1 | 1; whole: boolean }>): Readonly<{ head: Span; face?: Span }> | undefined {
  const body = moment.where.context.bodyOf?.(actor.id, { pose: moment.where.postureOf(actor.id).pose, side: actor.side });
  if (body === undefined) return undefined;
  const base = moment.feet.get(actor.id)!.feet.x - moment.where.shiftOf(actor.id).x;
  return { head: spanOfBox(actor.whole ? body.fullHead : body.headBox, base), ...(body.face && { face: spanOfBox(body.face, base) }) };
}

/** The nearest the feet may come (x): the actor's head off the target's face, and the target's head off the actor's face. */
function limitOf(moment: Moment, touch: Approach, side: -1 | 1): number | undefined {
  const { face, head, seeThrough = false } = touch.clear ?? {};
  const own = boxesOf(moment, { id: touch.by, side, whole: seeThrough });
  const pairs = own === undefined ? [] : [[face, own.head], [head, own.face]] as const;
  const limits = pairs.flatMap(([fixed, moving]) => (fixed === undefined || moving === undefined ? [] : [clearX(fixed, moving, side)]));
  if (limits.length === 0) return undefined;
  return side > 0 ? Math.min(...limits) : Math.max(...limits);
}

/** The stand point (x): in reach when it can be, but never so near that a head covers the other's face. */
function standX(moment: Moment, touch: Approach, feet: Point): number | undefined {
  const side = facing(moment, touch.by, touch.target);
  const arm = actorArm(moment, { id: touch.by, arm: touch.arm, side });
  if (arm === undefined) return undefined;
  const wanted = reachingX(feet, touch.target, arm) ?? feet.x;
  const limit = limitOf(moment, touch, side) ?? wanted;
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
