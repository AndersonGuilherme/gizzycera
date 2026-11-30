import { DomainError } from '../DomainError.ts';
import { Silhouette } from '../drawing/Silhouette.ts';
import { Placement } from '../scenario/Placement.ts';
import type { Point } from '../script/SceneElements.ts';
import type { PathKind } from '../script/StageElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

/**
 * `here`: a fly-across starts at `from` (the element is on stage) instead of the edge nearest to it; `edge`: an entrance
 * comes in from this x (px) instead of the edge's own (a pair walking in side by side).
 */
export type PathRequest = Readonly<{ kind: PathKind; from: Point; to?: Point; points?: readonly Point[]; aspect: AspectRatio; here?: boolean; edge?: number }>;
/** A path as a polyline of `SAMPLES + 1` points (a `points` path is as dense as its curve needs). */
export type PathShape = (request: PathRequest) => Point[];

const SAMPLES = 64;
const MARGIN = 0.15;
const ARC_RISE = 0.25;
const WAVE = 0.03;
const HOPS = [{ from: 0, until: 0.7, height: 0.2 }, { from: 0.7, until: 1, height: 0.08 }] as const;
const POINTS_SPACING = 4;

const sampled = (at: (progress: number) => Point): Point[] => Array.from({ length: SAMPLES + 1 }, (_empty, index) => at(index / SAMPLES));
const lerp = (from: Point, to: Point, progress: number): Point => ({ x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress });
const straight = (from: Point, to: Point): Point[] => sampled((progress) => lerp(from, to, progress));

function target(request: PathRequest): Point {
  if (request.to) return request.to;
  throw new DomainError(`o trajeto "${request.kind}" precisa de "to"`);
}

/** Where an exit toward `side` ends, and an entrance from `side` starts, off the frame (px along x). */
export const exitX = (side: -1 | 1, width: number): number => (side < 0 ? -MARGIN * width : (1 + MARGIN) * width);

const enter = (side: -1 | 1): PathShape => (request) => {
  const to = request.to ?? request.from;
  return straight({ x: request.edge ?? exitX(side, request.aspect.width()), y: to.y }, to);
};

// Off the frame along x: to the edge past it, or to `to` (a pair leaving together goes as far as the one behind needs).
const leave = (side: -1 | 1): PathShape => ({ from, to, aspect }) => straight(from, to ?? { x: exitX(side, aspect.width()), y: from.y });

function arc(request: PathRequest): Point[] {
  const [from, to] = [request.from, target(request)];
  const control = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - ARC_RISE * request.aspect.height() };
  return sampled((progress) => lerp(lerp(from, control, progress), lerp(control, to, progress), progress));
}

function flyAcross({ from, aspect, here }: PathRequest): Point[] {
  const { width, height } = { width: aspect.width(), height: aspect.height() };
  const [edge, far] = from.x <= width / 2 ? [-MARGIN * width, (1 + MARGIN) * width] : [(1 + MARGIN) * width, -MARGIN * width];
  const near = here ? from.x : edge;
  const wave = (progress: number) => (progress === 1 ? 0 : WAVE * height * Math.sin(2 * Math.PI * progress));
  return sampled((progress) => ({ x: near + (far - near) * progress, y: from.y + wave(progress) }));
}

// Straight down to the ground, or to `to` (where a falling character then stands).
const fall = ({ from, to, aspect }: PathRequest): Point[] => straight(from, to ?? { x: from.x, y: Placement.groundOf(aspect) });

function bounce(request: PathRequest): Point[] {
  const [from, to] = [request.from, target(request)];
  const height = request.aspect.height();
  return sampled((progress) => {
    const hop = HOPS.find(({ until }) => progress <= until)!;
    const local = (progress - hop.from) / (hop.until - hop.from);
    const base = lerp(from, to, progress);
    return { x: base.x, y: base.y - hop.height * height * 4 * local * (1 - local) };
  });
}

function through(request: PathRequest): Point[] {
  const { points } = request;
  if (!points || points.length < 2) throw new DomainError('o trajeto "points" precisa de pelo menos 2 pontos em "points"');
  return Silhouette.through(points, false).points(POINTS_SPACING);
}

/** One shape per path kind. */
export const PATH_SHAPES: Readonly<Record<PathKind, PathShape>> = {
  'enter-left': enter(-1),
  'enter-right': enter(1),
  'exit-left': leave(-1),
  'exit-right': leave(1),
  arc,
  'fly-across': flyAcross,
  fall,
  bounce,
  points: through,
};
