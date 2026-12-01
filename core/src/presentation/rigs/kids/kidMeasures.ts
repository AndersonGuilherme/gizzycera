import type { ArmSide } from '../../../domain/character/BodyAnchors.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';

/**
 * Where a kid's body parts are in the approved art (art units, feet at 0, 0, facing right in the 3/4 view): the
 * shoulders (`left` is the near one, `right` the far one, the side the kid faces), the arm's two segments, the neck the
 * head turns at, the head (its centre, radius and highest point, hair included), the face (eyes to mouth), the nose,
 * the cheeks and the torso; `height` scales the whole kid from the feet (Nini is the tallest).
 */
export type KidMeasures = Readonly<{
  shoulders: Readonly<Record<ArmSide, Point>>;
  arm: Readonly<{ upper: number; fore: number; thickness: number }>;
  neck: Point;
  head: Readonly<{ center: Point; radius: number; top: number }>;
  face: Rectangle;
  nose: Point;
  cheeks: Readonly<Record<ArmSide, Point>>;
  torso: Readonly<{ left: number; right: number; top: number; bottom: number }>;
  height: number;
}>;
