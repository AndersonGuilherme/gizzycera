import { DomainError } from '../DomainError.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { Point } from '../script/SceneElements.ts';
import type { PropFacts } from './ElementFacts.ts';

/**
 * Where a prop's drawing lands on the frame, like `Stance` for a character: drawn `height` px tall, its view box is
 * scaled so its ground point falls on `ground` (video pixels).
 */
export class PropFrame {
  readonly #facts: PropFacts;

  private constructor(facts: PropFacts) {
    this.#facts = facts;
  }

  static of(facts: PropFacts): PropFrame {
    return new PropFrame(facts);
  }

  /** The drawing's whole view box on the frame. */
  rectangleFor(ground: Point, height: number): Rectangle {
    const { viewBox } = this.#facts;
    const scale = height / viewBox.height;
    const corner = this.pointFor(ground, height, viewBox);
    return { x: corner.x, y: corner.y, width: viewBox.width * scale, height };
  }

  /** The part of the drawing that can hide a face on the frame: its declared cover, or its whole view box. */
  coverFor(ground: Point, height: number): Rectangle {
    const { cover } = this.#facts;
    if (cover === undefined) return this.rectangleFor(ground, height);
    const scale = height / this.#facts.viewBox.height;
    const corner = this.pointFor(ground, height, cover);
    return { x: corner.x, y: corner.y, width: cover.width * scale, height: cover.height * scale };
  }

  /** The point the whole item turns around (view box units): its pivot, or its ground point. */
  pivot(): Point {
    return this.#facts.pivot ?? this.#facts.ground;
  }

  /** A point of the drawing (view box units) on the frame. */
  pointFor(ground: Point, height: number, local: Point): Point {
    const scale = height / this.#facts.viewBox.height;
    const own = this.#facts.ground;
    return { x: ground.x + (local.x - own.x) * scale, y: ground.y + (local.y - own.y) * scale };
  }

  /** Where the ground point goes so that `anchor` lands on `at` (a prop held by its grip, hung by its string). */
  groundFor(anchor: string, at: Point, height: number): Point {
    const local = this.#facts.anchors[anchor];
    if (!local) throw new DomainError(`o objeto "${this.#facts.id}" não tem a âncora "${anchor}"`);
    const scale = height / this.#facts.viewBox.height;
    const own = this.#facts.ground;
    return { x: at.x + (own.x - local.x) * scale, y: at.y + (own.y - local.y) * scale };
  }
}
