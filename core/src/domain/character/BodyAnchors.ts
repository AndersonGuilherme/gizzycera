import type { Pose } from '../cast/PoseAndExpression.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { Point } from '../script/SceneElements.ts';
import type { ArmChain, JointAngles } from './HandReach.ts';

/** The named points of a body another character's hand can reach (`left` / `right` as in `ArmSide`). */
export const BODY_ANCHORS = [
  'nose', 'head-top', 'cheek-left', 'cheek-right', 'shoulder-left', 'shoulder-right', 'hand-left', 'hand-right', 'belly', 'back',
] as const;
export type BodyAnchor = (typeof BODY_ANCHORS)[number];

/** The anchors an animal has: it is petted on the head or the back, booped on the nose. */
export const ANIMAL_ANCHORS = ['nose', 'head-top', 'back'] as const satisfies readonly BodyAnchor[];

/** `right` is the side the character faces, as in `ArmGeometry`. */
export type ArmSide = 'left' | 'right';

/**
 * A rig's body, in rig units, facing right: where each anchor is in a pose, the arm chains (absent: armless) with the
 * pose's angles in each chain's own convention, so `HandReach.of(armAngles(pose, side), arms[side])` lands on the
 * `hand-<side>` anchor, how wide the body is, where its face is (eyes to mouth, which nothing may cover; absent: no
 * face to keep clear), the box its head draws in with what is drawn over it (headwear, features, the hair's cap) and
 * with all its hair (a ponytail hanging behind it too; absent: the stance's head), and whether the body is see-through.
 */
export type RigBody = Readonly<{
  anchors: (pose: Pose) => Partial<Record<BodyAnchor, Point>>;
  arms?: Readonly<Record<ArmSide, ArmChain>>;
  armAngles?: (pose: Pose, arm: ArmSide) => JointAngles;
  width: number;
  face?: Rectangle;
  headBox?: Rectangle;
  fullHeadBox?: Rectangle;
  seeThrough?: boolean;
}>;

/** The anchor of a paired part on one side: `sided('hand', 'left')` is `hand-left`. */
export function sided(base: 'cheek' | 'shoulder' | 'hand', side: ArmSide): BodyAnchor {
  return `${base}-${side}`;
}

const RADIANS = Math.PI / 180;

/** The point turned `degrees` around `pivot` the way SVG's `rotate(degrees cx cy)` turns it (a head tilting at the neck). */
export function turned(point: Point, pivot: Point, degrees: number): Point {
  const [cos, sin] = [Math.cos(degrees * RADIANS), Math.sin(degrees * RADIANS)];
  const [dx, dy] = [point.x - pivot.x, point.y - pivot.y];
  return { x: pivot.x + dx * cos - dy * sin, y: pivot.y + dx * sin + dy * cos };
}
