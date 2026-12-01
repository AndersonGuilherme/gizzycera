import type { CrowdPose } from '../../../../domain/crowd/CrowdCycle.ts';
import type { Point } from '../../../../domain/drawing/PathData.ts';

/**
 * An extra's body in its own units: feet at (0, 0), 200 units tall standing, up is −y. A big round head (a third of the
 * height, like the cast's kids), a rounded torso, noodle arms and short legs.
 */
export const CROWD_BODY = {
  height: 200, head: { y: -164, radius: 36 }, torso: { top: -130, width: 52, corner: 18 }, hips: -62, leg: 58,
  shoulder: { x: 22, y: -120 }, arm: 50, chalk: 2.6,
} as const;

/** A noodle limb: from its root, bending through `bend`, to its end (a hand or a foot). */
export type Limb = Readonly<{ from: Point; bend: Point; to: Point }>;

/** Where everything is in this pose: the drop of a seated body, the head's center, the arms and the legs (left, right). */
export type CrowdBodyShape = Readonly<{ drop: number; head: Point; arms: readonly [Limb, Limb]; legs: readonly [Limb, Limb]; pointing: -1 | 1 | 0 }>;

const SIDES = [-1, 1] as const;
// The arm's angle from hanging down, outwards: at rest, all the way up in a cheer, and pointing at the sky.
const ARM_ANGLE = { down: 12, up: 152, point: 168 } as const;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const mix = (from: number, to: number, share: number) => from * (1 - share) + to * share;
const mixPoint = (from: Point, to: Point, share: number): Point => ({ x: mix(from.x, to.x, share), y: mix(from.y, to.y, share) });

// One arm: its angle from the arms' raise (the leading arm turns to the pointing angle and the other one rests), pulled
// to the chest by a clap.
function armOf(pose: CrowdPose, side: -1 | 1, { lead, drop }: Readonly<{ lead: -1 | 1; drop: number }>): Limb {
  const raise = mix(ARM_ANGLE.down, ARM_ANGLE.up, pose.arms);
  const angle = side === lead ? mix(raise, ARM_ANGLE.point, pose.point) : mix(raise, ARM_ANGLE.down + 10, pose.point);
  const from = { x: side * CROWD_BODY.shoulder.x, y: CROWD_BODY.shoulder.y + drop };
  const reach = { x: from.x + side * CROWD_BODY.arm * Math.sin(toRadians(angle)), y: from.y + CROWD_BODY.arm * Math.cos(toRadians(angle)) };
  const to = mixPoint(reach, { x: side * 5, y: -100 + drop }, pose.clap);
  const middle = mixPoint(from, to, 0.5);
  return { from, bend: { x: middle.x + side * 7, y: middle.y + 3 }, to };
}

// One leg: straight down when standing; sitting on the grass, the legs lie forward and apart.
function legOf(pose: CrowdPose, side: -1 | 1, drop: number): Limb {
  const from = { x: side * 10, y: CROWD_BODY.hips + drop };
  const to = { x: side * mix(12, 40, pose.sit), y: mix(0, -2, pose.sit) };
  const middle = mixPoint(from, to, 0.5);
  return { from, bend: { x: middle.x + side * 6 * pose.sit, y: middle.y - 16 * pose.sit }, to };
}

/** The body of a pose; `lead` is the arm that points (the figure's side). */
export function crowdBodyOf(pose: CrowdPose, lead: -1 | 1): CrowdBodyShape {
  const drop = CROWD_BODY.leg * pose.sit;
  const head = { x: 0, y: CROWD_BODY.head.y + drop + 6 * Math.max(0, pose.headDown) };
  const arms = SIDES.map((side) => armOf(pose, side, { lead, drop })) as unknown as readonly [Limb, Limb];
  const legs = SIDES.map((side) => legOf(pose, side, drop)) as unknown as readonly [Limb, Limb];
  return { drop, head, arms, legs, pointing: pose.point > 0.5 ? lead : 0 };
}

/** The limb as an SVG path (a quadratic through its bend). */
export const limbPath = ({ from, bend, to }: Limb): string => `M${from.x} ${from.y} Q${bend.x} ${bend.y} ${to.x} ${to.y}`;
