import { sided, type ArmSide, type BodyAnchor } from '../character/BodyAnchors.ts';
import { REACH_SHARE } from '../character/ReachSolver.ts';
import type { ArmSpan, FigureBody } from './contactBodies.ts';
import type { Point } from '../script/SceneElements.ts';
import type { ExtraInScene, TouchKind } from '../script/StageElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { extraIn } from './elementList.ts';
import type { Posture } from './Postures.ts';
import type { ContactKind } from './contactWindows.ts';
import { drawnPoint, type Moment } from './stageLayout.ts';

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

/** A target's body, how far it is shifted, and an animal extra's feet (it reacts around them; a character's drawing moves it). */
type Found = Readonly<{ body: FigureBody; shift: Point; feet?: Point }>;

function animalBody(moment: Moment, target: string, extra: ExtraInScene): Found | undefined {
  const { context } = moment.where;
  const facts = context.facts.animal(extra.animal);
  const spot = { ...ElementPlacement.extraSpot(extra, target, context.aspect), ...drawnPoint(moment, target) };
  const body = facts && context.animalBodyOf?.(facts, spot);
  return body && { body, shift: { x: 0, y: 0 }, feet: { x: spot.x, y: spot.y } };
}

/** A target's body as drawn now: a character's (on its base spot, then shifted where it is), or an animal's on its spot. */
export function targetBody(moment: Moment, target: string, posture: Posture): Found | undefined {
  const extra = extraIn(moment.where.stage.scene, target);
  if (extra !== undefined) return animalBody(moment, target, extra);
  const body = moment.where.context.bodyOf?.(target, posture);
  return body && { body, shift: moment.where.shiftOf(target) };
}

/** A target's anchor as drawn now, in px. */
export function targetPoint(moment: Moment, target: Readonly<{ id: string; anchor: BodyAnchor; posture: Posture } & Partial<Aiming>>): Point | undefined {
  const found = targetBody(moment, target.id, target.posture);
  const point = found?.body.anchor(target.anchor);
  return point && found && flanked({ x: point.x + found.shift.x, y: point.y + found.shift.y }, found.body, target);
}

/** Who aims at an anchor: the contact's kind and where the actor stands (x, px). */
export type Aiming = Readonly<{ kind: ContactKind; from: number }>;

// A tickle or a poke at the belly goes to the near flank (the side of the tummy), this share of the half-width over.
const FLANK_SHARE = 0.6;
const FLANKED: ReadonlySet<ContactKind> = new Set(['tickle', 'poke']);

/**
 * Where a contact's hand goes on an anchor (px): a tickle or a poke at the belly goes to its flank nearer the actor, 60 %
 * of the body's half-width over (inside its outline); everything else to the anchor itself.
 */
export function flanked(point: Point, body: FigureBody, aim: Readonly<{ anchor: BodyAnchor } & Partial<Aiming>>): Point {
  if (aim.kind === undefined || aim.from === undefined || aim.anchor !== 'belly' || !FLANKED.has(aim.kind)) return point;
  return { x: point.x + (Math.sign(aim.from - point.x) || 1) * FLANK_SHARE * (body.width / 2), y: point.y };
}

export type ActorArm = Readonly<{ shoulder: Point; reach: number }>;

const spanOf = (moment: Moment, actor: Readonly<{ id: string; arm: ArmSide; side: -1 | 1 }>): ArmSpan | undefined =>
  moment.where.context.bodyOf?.(actor.id, { pose: moment.where.poseOf(actor.id), side: actor.side })?.arms?.[actor.arm];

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

