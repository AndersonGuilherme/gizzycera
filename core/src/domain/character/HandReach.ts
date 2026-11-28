import type { Point } from '../script/SceneElements.ts';

/** An arm's angles in degrees: `shoulder` 0 hangs down, `elbow` is relative to the upper arm; `foreshortening` shrinks the upper arm. */
export type JointAngles = Readonly<{ shoulder: number; elbow: number; foreshortening?: number }>;
/**
 * Where an arm hangs from and how long it is, in rig units; `turn` 1 when a positive angle turns the arm the way
 * `rotate(-angle)` does in the drawing (Gizzy), -1 when it turns the way `rotate(+angle)` does (lia-style).
 */
export type ArmChain = Readonly<{ shoulder: Point; upper: number; fore: number; turn: -1 | 1 }>;

const RADIANS = Math.PI / 180;

// R(θ) applied to the hanging segment (0, length): (−length·sin θ, length·cos θ).
function segment(from: Point, degrees: number, length: number): Point {
  const angle = degrees * RADIANS;
  return { x: from.x - length * Math.sin(angle), y: from.y + length * Math.cos(angle) };
}

/** Where the hand ends up: the upper arm turned at the shoulder, then the forearm turned at the elbow. */
export class HandReach {
  static of(angles: JointAngles, chain: ArmChain): Point {
    const { shoulder, upper, fore, turn } = chain;
    const elbow = segment(shoulder, -turn * angles.shoulder, upper * (angles.foreshortening ?? 1));
    return segment(elbow, -turn * (angles.shoulder + angles.elbow), fore);
  }
}
