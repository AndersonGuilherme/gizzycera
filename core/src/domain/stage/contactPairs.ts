import { REACH_SHARE } from '../character/ReachSolver.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { Point } from '../script/SceneElements.ts';
import { movedBody, type ArmSpan, type FigureBody } from './contactBodies.ts';
import { targetBody } from './contactReach.ts';
import { holdPoint } from './handHolds.ts';
import type { ContactWindow } from './contactWindows.ts';
import type { Postures } from './Postures.ts';
import type { Moment } from './stageLayout.ts';

// The hands meet this share of the shorter arm above the higher shoulder.
const RAISE = 0.6;

const centreOf = (arms: NonNullable<FigureBody['arms']>): number => (arms.left.shoulder.x + arms.right.shoulder.x) / 2;

/** The arm of `body` whose shoulder is nearer `other` (the one facing it). */
function facingArm(body: FigureBody, other: FigureBody): ArmSpan {
  const [arms, there] = [body.arms!, centreOf(other.arms!)];
  return Math.abs(arms.left.shoulder.x - there) < Math.abs(arms.right.shoulder.x - there) ? arms.left : arms.right;
}

/** The height the hands meet at when both reach it: 0.6 of the shorter arm above the higher shoulder (px). */
const wantedHeight = (one: ArmSpan, other: ArmSpan): number => Math.min(one.shoulder.y, other.shoulder.y) - RAISE * Math.min(one.length, other.length);

/** How far (px) an arm reaches along one axis when its target is `offset` off its shoulder on the other (0: out of reach). */
const spare = (arm: ArmSpan, offset: number): number => Math.sqrt(Math.max(0, (REACH_SHARE * arm.length) ** 2 - offset ** 2));

/** The heights (px) an arm reaches at `x`, inside `REACH_SHARE` of its length (out of reach: its shoulder's own). */
function heightsAt(arm: ArmSpan, x: number): Readonly<{ low: number; high: number }> {
  const half = spare(arm, x - arm.shoulder.x);
  return { low: arm.shoulder.y - half, high: arm.shoulder.y + half };
}

// Half a palm, as a share of the head's width: each hand stops this far short of the meeting point, so both show.
const HALF_PALM = 0.09;
const halfPalm = (body: FigureBody): number => HALF_PALM * body.head;

/** Where `body`'s palm goes for a meeting point (px): half a palm back toward its own side of it. */
export function palmAt(body: FigureBody, other: FigureBody, meeting: Point): Point {
  const back = Math.sign(centreOf(body.arms!) - centreOf(other.arms!)) || 1;
  return { x: meeting.x + back * halfPalm(body), y: meeting.y };
}

/** The highest the hands may meet (px, y down) for `body`'s palm to keep a palm off its own face: under it when beside it. */
function underFace(body: FigureBody, other: FigureBody, x: number): number {
  const [face, margin] = [body.face, 2 * halfPalm(body)];
  const palm = palmAt(body, other, { x, y: 0 }).x;
  const beside = face !== undefined && palm > face.x - margin && palm < face.x + face.width + margin;
  return beside ? face.y + face.height + margin : Number.NEGATIVE_INFINITY;
}

/**
 * Where two armed characters' hands meet (px, as both bodies are given): midway between their facing shoulders, 0.6 of
 * the shorter arm above the higher shoulder (lower when a palm there would lie beside its own face: under that face),
 * brought down (or up) until both reach it; when no height is in reach of both, halfway between the heights each
 * reaches (the arms clamp, the check reports it). The same either way round. Each palm stops half a palm short of it.
 */
export function meetingPoint(first: FigureBody, second: FigureBody): Point {
  const [one, other] = [facingArm(first, second), facingArm(second, first)];
  const x = (one.shoulder.x + other.shoulder.x) / 2;
  const [mine, theirs] = [heightsAt(one, x), heightsAt(other, x)];
  const [low, high] = [Math.max(mine.low, theirs.low), Math.min(mine.high, theirs.high)];
  const wanted = Math.max(wantedHeight(one, other), underFace(first, second, x), underFace(second, first, x));
  return { x, y: low > high ? (low + high) / 2 : Math.min(high, Math.max(low, wanted)) };
}

/** The gap (px) from the right edge of a box on the left to the left edge of one on its right (negative: they overlap). */
const apart = (left: Rectangle | undefined, right: Rectangle | undefined): number =>
  (left === undefined || right === undefined ? Number.POSITIVE_INFINITY : right.x - (left.x + left.width));

/** How far `first` may come toward `second` (px) before a whole head lies over the other's face, `side` the way it faces. */
export function clearWay(first: FigureBody, second: FigureBody, side: -1 | 1): number {
  const [left, right] = side > 0 ? [first, second] : [second, first];
  return Math.min(apart(left.fullHead, right.face), apart(left.face, right.fullHead));
}

/** How far `first` must come toward `second` (px, never back) for a meeting point at `height` to be in reach of both arms. */
export function reachingWay(first: FigureBody, second: FigureBody, height: number): number {
  const [one, other] = [facingArm(first, second), facingArm(second, first)];
  const room = 2 * Math.min(spare(one, height - one.shoulder.y), spare(other, height - other.shoulder.y));
  return Math.max(0, Math.abs(other.shoulder.x - one.shoulder.x) - room);
}

/**
 * How far `first` walks toward `second` (px; negative: back) facing `side`: until the meeting point is in reach of both
 * arms at the height it is used at there (0.6 of the shorter arm up, or lower, under a face a palm would lie beside),
 * but never so near that either whole head covers the other's face.
 */
export function pairAdvance(first: FigureBody, second: FigureBody, side: -1 | 1): number {
  const [clear, arms] = [clearWay(first, second, side), [facingArm(first, second), facingArm(second, first)] as const];
  const near = Math.min(reachingWay(first, second, wantedHeight(...arms)), clear);
  const height = meetingPoint(movedBody(first, { x: side * near, y: 0 }), second).y;
  return Math.min(reachingWay(first, second, height), clear);
}

/** A character's body as drawn now (px), in its posture now; none without one or without arms. */
function armedNow(moment: Moment, postures: Postures, id: string): FigureBody | undefined {
  const found = targetBody(moment, id, postures.at(id, moment.frame));
  return found?.body.arms === undefined ? undefined : movedBody(found.body, found.shift);
}

/** Where a pair contact's actor puts its palm this frame (px), the two bodies as drawn now; none without both armed bodies. */
export function meetingNow(window: ContactWindow, moment: Moment, postures: Postures): Point | undefined {
  const [actor, target] = [armedNow(moment, postures, window.actor), armedNow(moment, postures, window.target)];
  return actor === undefined || target === undefined ? undefined : palmAt(actor, target, meetingPoint(actor, target));
}

/** Where a pair holding hands holds them this frame (px), the two bodies as drawn now; none without both armed bodies. */
export function holdNow(window: ContactWindow, moment: Moment, postures: Postures): Point | undefined {
  const [actor, target] = [armedNow(moment, postures, window.actor), armedNow(moment, postures, window.target)];
  return actor === undefined || target === undefined ? undefined : holdPoint(actor, target);
}

