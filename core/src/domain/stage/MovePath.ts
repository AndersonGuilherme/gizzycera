import type { Point } from '../script/SceneElements.ts';
import { PATH_SHAPES, type PathRequest } from './pathShapes.ts';

export type { PathRequest } from './pathShapes.ts';

const distance = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y);

function cumulative(polyline: readonly Point[]): number[] {
  const reach = [0];
  for (let index = 1; index < polyline.length; index += 1) reach.push(reach[index - 1]! + distance(polyline[index - 1]!, polyline[index]!));
  return reach;
}

/** The route of an element across the frame, walked by arc length so it keeps a steady pace. */
export class MovePath {
  readonly #polyline: readonly Point[];
  readonly #reach: readonly number[];
  readonly #frame: Readonly<{ width: number; height: number }>;

  private constructor(polyline: readonly Point[], frame: Readonly<{ width: number; height: number }>) {
    this.#polyline = polyline;
    this.#frame = frame;
    this.#reach = cumulative(polyline);
  }

  /** Throws a `DomainError` when the kind needs a `to` or `points` the request lacks. */
  static of(request: PathRequest): MovePath {
    const frame = { width: request.aspect.width(), height: request.aspect.height() };
    return new MovePath(PATH_SHAPES[request.kind](request), frame);
  }

  /** The point `progress` (0 to 1) of the way along the path's length. */
  pointAt(progress: number): Point {
    const total = this.#reach[this.#reach.length - 1]!;
    const along = Math.min(1, Math.max(0, progress)) * total;
    const next = Math.max(1, this.#reach.findIndex((reach) => reach >= along));
    const span = this.#reach[next]! - this.#reach[next - 1]!;
    const fraction = span === 0 ? 0 : (along - this.#reach[next - 1]!) / span;
    const [from, to] = [this.#polyline[next - 1]!, this.#polyline[next]!];
    return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
  }

  /** In frame widths. */
  length(): number {
    return this.#reach[this.#reach.length - 1]! / this.#frame.width;
  }

  start(): Point {
    return this.#polyline[0]!;
  }

  end(): Point {
    return this.#polyline[this.#polyline.length - 1]!;
  }

  /** Whether the path ends outside the frame (exits and fly-across). */
  leavesFrame(): boolean {
    const { x, y } = this.end();
    return x < 0 || x > this.#frame.width || y < 0 || y > this.#frame.height;
  }
}
