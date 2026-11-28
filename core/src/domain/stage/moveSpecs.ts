import type { Point } from '../script/SceneElements.ts';
import type { MoveJson } from '../script/StageElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { kindIn } from './elementList.ts';
import type { MoveSpec } from './stageFlight.ts';
import { drawnPoint, type Moment } from './stageLayout.ts';
import { elementPoint, type Where } from './stagePixels.ts';

// A points path whose first point is farther than this (px) from where the element is starts with a leg from there.
const JOINED = 0.5;

/** The path's points in px, led in from `from` so the element never jumps to the first one. */
function ledPoints(move: MoveJson, from: Point | undefined, end: Where): Point[] | undefined {
  const points = move.points?.map((point) => ElementPlacement.pointOf(point, end.context.aspect));
  const first = points?.[0];
  const apart = from !== undefined && first !== undefined && Math.hypot(first.x - from.x, first.y - from.y) > JOINED;
  return apart ? [from, ...points!] : points;
}

/**
 * A character's walk along points, or its fall, ends where the character then stands: in 9:16 the one behind stands
 * lifted, and a fall cutting a walk lands where the walk would have left it. It never snaps there when it stops (A2, A3).
 */
function standingEnd(spec: MoveSpec, end: Where): MoveSpec {
  const feet = elementPoint(end, spec.who);
  if (feet === undefined) return spec;
  if (spec.path === 'fall') return { ...spec, to: feet };
  if (spec.path !== 'points' || spec.points === undefined) return spec;
  return { ...spec, points: [...(spec.points.length > 1 ? spec.points.slice(0, -1) : spec.points), feet] };
}

/**
 * The end is where the element lands in the state; a move with no `to` keeps none, so an arc without one plans nothing
 * (F8). A prop's fall drops straight down from where it is drawn (its `to` is not where it lands).
 */
const targetOf = (move: MoveJson, end: Where): Point | undefined =>
  (move.to === undefined || move.path === 'fall' ? undefined : elementPoint(end, move.who));

export function moveSpec(move: MoveJson, start: Moment, end: Where): MoveSpec {
  const drawn = drawnPoint(start, move.who);
  const points = ledPoints(move, drawn, end);
  const from = drawn ?? points?.[0];
  const spec: MoveSpec = { who: move.who, kind: 'travel', path: move.path, easing: move.easing ?? 'smooth', asked: move.duration, from, to: targetOf(move, end), points };
  return kindIn(start.where.stage.scene, move.who) === 'character' ? standingEnd(spec, end) : spec;
}
