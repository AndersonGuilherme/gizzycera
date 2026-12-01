import type { Rectangle } from '../../../domain/layout/Box.ts';
import { turned } from '../../../domain/character/BodyAnchors.ts';
import { Silhouette } from '../../../domain/drawing/Silhouette.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';

/** How far a drawing reaches each way, in rig units. */
export type Extent = Readonly<{ left: number; top: number; right: number; bottom: number }>;

const NOTHING: Extent = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
const SPACING = 4;
const OUTLINES = new Map<string, readonly Point[]>();

const grown = (extent: Extent, { x, y }: Point): Extent =>
  ({ left: Math.min(extent.left, x), top: Math.min(extent.top, y), right: Math.max(extent.right, x), bottom: Math.max(extent.bottom, y) });

/** How far every point of every drawing reaches (and `from`, when given: an extent they grow). */
export const extentOf = (drawings: readonly (readonly Point[])[], from = NOTHING): Extent => drawings.reduce((sofar, points) => points.reduce(grown, sofar), from);

/** The rectangle of an extent, `margin` wider on each side (the chalk line). */
export const rectangleAround = (extent: Extent, margin: number): Rectangle =>
  ({ x: extent.left - margin, y: extent.top - margin, width: extent.right - extent.left + 2 * margin, height: extent.bottom - extent.top + 2 * margin });

/** The points along an outline (open or closed; each `M` starts a stroke of its own), sampled once. */
export function outlinePoints(path: string): readonly Point[] {
  const known = OUTLINES.get(path);
  if (known) return known;
  const strokes = path.split('M').filter((stroke) => stroke.trim() !== '').map((stroke) => Silhouette.parse(`M${stroke}`).points(SPACING));
  OUTLINES.set(path, strokes.flat());
  return OUTLINES.get(path)!;
}

/** A part drawn from its joint at (0, 0), `scale` times its size: `translate(joint) rotate(angle) scale(scale)`. */
export const hungPoints = (path: string, joint: Point, turn: Readonly<{ angle: number; scale?: number }>): Point[] =>
  outlinePoints(path).map(({ x, y }) => turned({ x: joint.x + x * (turn.scale ?? 1), y: joint.y + y * (turn.scale ?? 1) }, joint, turn.angle));

/** Parts drawn in place, turned `angle` degrees around `pivot`: `rotate(angle pivot)`. */
export const turnedPoints = (paths: readonly string[], pivot: Point, angle: number): Point[] =>
  paths.flatMap((path) => outlinePoints(path).map((point) => turned(point, pivot, angle)));

/** The corners of a rectangle (a head box: it already holds the head in every pose). */
export const cornersOf = ({ x, y, width, height }: Rectangle): Point[] =>
  [{ x, y }, { x: x + width, y }, { x, y: y + height }, { x: x + width, y: y + height }];

/** Points lifted `lift` rig units (a body's rise or crouch: negative is up). */
export const lifted = (points: readonly Point[], lift: number): Point[] => points.map(({ x, y }) => ({ x, y: y + lift }));
