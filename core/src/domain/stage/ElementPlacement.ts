import { Placement, type Spot } from '../scenario/Placement.ts';
import type { ExtraInScene, ElementPosition, Place } from '../script/StageElements.ts';
import type { Point } from '../script/SceneElements.ts';
import { NAMED_POSITIONS } from '../script/Scene.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

/** A person's drawing inside the shared rig frame (Stance STANDARD: soles 590, head top 37, view box 630). */
export const BODY_SHARE = (590 - 37) / 630;

// How far above the ground, in spot heights, feet must be to be up in the air.
const ALOFT_SHARE = 0.25;
// Frame fractions of each named position; `undefined` y means the ground.
const POSITIONS: Readonly<Record<ElementPosition, Readonly<{ x: number; y?: number }>>> = {
  'far-left': { x: 0.1 },
  left: { x: 0.3 },
  center: { x: 0.5 },
  right: { x: 0.7 },
  'far-right': { x: 0.9 },
  'sky-left': { x: 0.25, y: 0.24 },
  'sky-center': { x: 0.5, y: 0.2 },
  'sky-right': { x: 0.75, y: 0.24 },
};
/** Where a character stands by name. */
export type CharacterPosition = (typeof NAMED_POSITIONS)[number];
const DIRECTION_SIDES: Readonly<Record<string, -1 | 1>> = { left: -1, right: 1 };

/** Where the elements of a scene stand on the frame, in video pixels. */
export class ElementPlacement {
  static pointOf(place: Place, aspect: AspectRatio): Point {
    if (typeof place !== 'string') return { x: place.x * aspect.width(), y: place.y * aspect.height() };
    const { x, y } = POSITIONS[place];
    return { x: x * aspect.width(), y: y === undefined ? Placement.groundOf(aspect) : y * aspect.height() };
  }

  /** The inverse of `pointOf` for a point: video pixels back to frame fractions. */
  static placeOf(point: Point, aspect: AspectRatio): Point {
    return { x: point.x / aspect.width(), y: point.y / aspect.height() };
  }

  /**
   * Where a character stands in place of an element: a named position becomes the nearest of left, center and right
   * (by its x); a point stays the point.
   */
  static characterPositionOf(place: Place): CharacterPosition | Point {
    if (typeof place !== 'string') return place;
    const { x } = POSITIONS[place];
    const distance = (position: CharacterPosition) => Math.abs(POSITIONS[position].x - x);
    return NAMED_POSITIONS.reduce((nearest, position) => (distance(position) < distance(nearest) ? position : nearest));
  }

  /** The height of a person's drawing standing alone (the rig frame is taller than the body). */
  static characterHeight(aspect: AspectRatio): number {
    return Placement.soloHeightOf(aspect) * BODY_SHARE;
  }

  /**
   * Whether the feet of a spot are up in the air: more than a quarter of its height above the ground line (`ground`, px).
   * A sky position is; the stage, its back row (a little higher in 9:16) and a point just above the ground are not.
   */
  static aloft(spot: Spot, ground: number): boolean {
    return ground - spot.y > spot.height * ALOFT_SHARE;
  }

  static extraSpot(extra: ExtraInScene, id: string, aspect: AspectRatio): Spot {
    const feet = ElementPlacement.pointOf(extra.position, aspect);
    const told = DIRECTION_SIDES[extra.direction ?? 'front'];
    const side = told ?? (feet.x <= aspect.width() / 2 ? 1 : -1);
    return { character: id, x: feet.x, y: feet.y, height: Placement.soloHeightOf(aspect) * (extra.scale ?? 1), side };
  }
}
