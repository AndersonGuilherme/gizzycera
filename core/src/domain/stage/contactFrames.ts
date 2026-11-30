import type { Hand } from '../character/ArmGeometry.ts';
import type { ArmOverride } from '../character/ArmOverride.ts';
import { overlayAt, reachBlend, swung } from './contactMotion.ts';
import { flanked, targetBody } from './contactReach.ts';
import { holdNow, meetingNow } from './contactPairs.ts';
import { asAnimal, respondedPoint, responseAt } from './contactResponses.ts';
import { within } from './contactRise.ts';
import { handFor, tiltToward, touchesByTip } from './heldTip.ts';
import { hugArms, hugTilt } from './hugFrames.ts';
import type { ContactKind, ContactWindow } from './contactWindows.ts';
import type { Posture, Postures } from './Postures.ts';
import { FPS } from './stageFlight.ts';
import type { Moment } from './stageLayout.ts';
import type { CharacterReach } from './StageView.ts';
import type { Point } from '../script/SceneElements.ts';

// The hand shape of each contact; one holding a prop grips it.
const HANDS: Readonly<Record<ContactKind, Hand>> = { tickle: 'open', poke: 'index', touch: 'open', pat: 'open', 'high-five': 'open', 'hold-hands': 'fist', hug: 'open' };

type Aim = Readonly<{ anchor: Point; head: number }>;
type Aiming = (window: ContactWindow, moment: Moment, postures: Postures) => Aim | undefined;

/** The target's anchor as drawn now (px), and its head's width; an animal extra's moves with its bob or lean away. */
function anchorAim(window: ContactWindow, moment: Moment, postures: Postures): Aim | undefined {
  const found = targetBody(moment, window.target, postures.at(window.target, moment.frame));
  const anchor = found?.body.anchor(window.anchor);
  if (found === undefined || anchor === undefined) return undefined;
  const aim = { anchor: window.anchor, kind: window.kind, from: moment.feet.get(window.actor)?.feet.x };
  const point = flanked({ x: anchor.x + found.shift.x, y: anchor.y + found.shift.y }, found.body, aim);
  if (found.feet === undefined) return { anchor: point, head: found.body.head };
  const response = responseAt(asAnimal(window), moment.frame / FPS, found.body.height);
  return { anchor: respondedPoint(point, response, found.feet), head: found.body.head };
}

/** Where a pair's hands meet as both are drawn now (px), by `find`; no head to lift by. */
const inTheAir = (find: typeof meetingNow): Aiming => (window, moment, postures) => {
  const point = find(window, moment, postures);
  return point && { anchor: point, head: 0 };
};

// What a contact's hand aims at: a pair's meeting point in the air (held hands: low between them), else the target's anchor.
const AIMS: Readonly<Partial<Record<ContactKind, Aiming>>> = { 'high-five': inTheAir(meetingNow), 'hold-hands': inTheAir(holdNow) };
const aimOf: Aiming = (window, moment, postures) => (AIMS[window.kind] ?? anchorAim)(window, moment, postures);
// Hands that meet in the air stay on that point in the stage: they follow neither body's motion.
const UNFOLLOWED: ReadonlySet<ContactKind> = new Set(['high-five', 'hold-hands']);

const shifted = (point: Point | undefined, shift: Point): Point | undefined => point && { x: point.x + shift.x, y: point.y + shift.y };

const lengthOf = (span: Readonly<{ length: number }> | undefined): number => span?.length ?? Number.POSITIVE_INFINITY;

/** The reaching hand in the pose (px, on the base spot): the facing one is the `hand` anchor (a held prop's), the other the body's. */
const poseHand = (window: ContactWindow, moment: Moment, posture: Posture): Point | undefined =>
  (window.arm === 'right' ? moment.where.context.anchorOf(window.actor, 'hand', posture) : moment.where.context.bodyOf?.(window.actor, posture)?.anchor('hand-left'));

/** The actor's reaching hand in its pose (no reach), and its shoulder, as drawn now (px). */
function actorPoints(window: ContactWindow, moment: Moment, postures: Postures): Readonly<{ hand?: Point; shoulder?: Point; length: number }> {
  const posture = postures.at(window.actor, moment.frame);
  const shift = moment.where.shiftOf(window.actor);
  const span = moment.where.context.bodyOf?.(window.actor, posture)?.arms?.[window.arm];
  const hand = shifted(poseHand(window, moment, posture), shift);
  return { hand, shoulder: shifted(span?.shoulder, shift), length: lengthOf(span) };
}

/** The point, brought back along its line to the shoulder to where the arm reaches (an anchor out of reach: the arm clamps). */
const withinReach = (point: Point, shoulder: Point | undefined, length: number): Point => (shoulder === undefined ? point : within(point, shoulder, length));

const between = (from: Point, to: Point, share: number): Point => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });

/**
 * Where the hand aims this frame (px): from the pose's own hand toward the target's anchor as drawn now (with a held
 * prop that has a tip, where the hand puts the tip on it, the prop tilted toward it), eased by `reachBlend`, with the
 * contact's overlay moving the aim (a tickle swings it around the shoulder, a pat lifts it by a share of the target's
 * head). The hand travels a straight eased path; it never swings past the target.
 */
function aimNow(window: ContactWindow, moment: Moment, postures: Postures): Readonly<{ point: Point; blend: number; extend: number }> | undefined {
  const target = aimOf(window, moment, postures);
  if (target === undefined) return undefined;
  const { swing, extend, lift } = overlayAt(window.kind, (moment.frame - window.reached) / FPS);
  const { hand, shoulder, length } = actorPoints(window, moment, postures);
  const tilt = fullTilt(window, moment, { shoulder, anchor: target.anchor });
  const goal = handFor(moment, { with: window.with, side: window.side, tilt }, target.anchor);
  const aim = withinReach(swung({ x: goal.x, y: goal.y - lift * target.head }, shoulder, swing), shoulder, length);
  const blend = reachBlend(window, moment.frame);
  return { point: between(hand ?? aim, aim, blend), blend, extend };
}

/** How far a held prop with a tip tilts once the hand is there (degrees clockwise): toward the anchor; others: none. */
function fullTilt(window: ContactWindow, moment: Moment, way: Readonly<{ shoulder?: Point; anchor: Point }>): number {
  return way.shoulder === undefined || !touchesByTip(moment, window.with) ? 0 : tiltToward(way.shoulder, way.anchor, window.side);
}

/** The tilt of the contact's held prop this frame (degrees clockwise, around its grip), eased on and off with the reach. */
export function contactTilt(window: ContactWindow, moment: Moment, postures: Postures): number {
  const target = aimOf(window, moment, postures);
  const { shoulder } = actorPoints(window, moment, postures);
  return target === undefined ? 0 : fullTilt(window, moment, { shoulder, anchor: target.anchor }) * reachBlend(window, moment.frame);
}

/**
 * The actor's arm in one frame of a contact, aimed at `aimNow` from its feet (the solver aims it every frame). `follow`
 * is the target: the drawing adds its body's motion (breathing, a bob) to the aim.
 */
export function contactArm(window: ContactWindow, moment: Moment, postures: Postures): ArmOverride | undefined {
  const feet = moment.feet.get(window.actor)?.feet;
  const now = feet && aimNow(window, moment, postures);
  if (feet === undefined || now === undefined) return undefined;
  const toward = { x: now.point.x - feet.x, y: now.point.y - feet.y };
  return { arm: window.arm, blend: now.blend, toward, extend: now.extend, ...handOf(window) };
}

/** How the contact's hand is drawn: its shape (gripping what it holds), and whose body motion its aim follows. */
function handOf(window: ContactWindow): Pick<ArmOverride, 'hand' | 'follow'> {
  const hand = window.with === undefined ? HANDS[window.kind] : 'fist';
  return UNFOLLOWED.has(window.kind) ? { hand } : { hand, follow: window.target };
}

// A hug takes both arms to its fixed pose; any other contact aims one arm.
const armsOf = (windows: readonly ContactWindow[], moment: Moment, postures: Postures): ArmOverride[] =>
  windows.flatMap((window) => (window.hug === undefined ? (contactArm(window, moment, postures) ?? []) : hugArms(window, moment.frame)));

/**
 * Every character a contact takes the arms of at the moment's frame: its arms (the moment's own posture, worked out once
 * a frame), the side it faces toward its target and, hugging, its head's tilt.
 */
export function contactReaches(moment: Moment, postures: Postures): CharacterReach[] {
  const windows = postures.contactsAt(moment.frame);
  const actors = [...new Set(windows.map(({ actor }) => actor))];
  return actors.flatMap((character) => {
    const arms = moment.where.postureOf(character).arms ?? [];
    const side = windows.filter((window) => window.actor === character && window.side !== undefined).at(-1)?.side;
    return arms.length === 0 ? [] : [{ character, arms, ...(side && { side }), ...hugTilt(windows, character, moment.frame) }];
  });
}

/** A character's posture at the moment's frame with the arms its contacts reach with (none: its posture as it is). */
export function contactPosture(moment: Moment, postures: Postures, character: string): Posture {
  const posture = postures.at(character, moment.frame);
  const own = postures.contactsAt(moment.frame).filter(({ actor }) => actor === character);
  const arms = armsOf(own, moment, postures);
  return arms.length === 0 ? posture : { ...posture, arms };
}
