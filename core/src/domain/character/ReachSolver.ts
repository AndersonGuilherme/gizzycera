import type { Point } from '../script/SceneElements.ts';
import { HandReach, type ArmChain, type JointAngles } from './HandReach.ts';

export type ReachSolution = Readonly<{ angles: JointAngles; hand: Point; reached: boolean }>;

/** A reach aims inside this share of the arm's length, so the arm never locks straight. */
export const REACH_SHARE = 0.85;
const MAX_BEND = (150 * Math.PI) / 180;
const DEGREES = 180 / Math.PI;

export const armLength = (chain: ArmChain): number => chain.upper + chain.fore;

// Closest distance the hand may come to the shoulder: the elbow bent at most MAX_BEND, and never under |upper − fore|.
function minReach({ upper, fore }: ArmChain): number {
  const bent = Math.sqrt(upper * upper + fore * fore - 2 * upper * fore * Math.cos(Math.PI - MAX_BEND));
  return Math.max(Math.abs(upper - fore), bent);
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const acosSafe = (cosine: number) => Math.acos(clamp(cosine, -1, 1));

// Direction angle of a segment in the drawing's convention: (−L·sin φ, L·cos φ). A target on the shoulder points down.
function directionOf(dx: number, dy: number): number {
  return dx === 0 && dy === 0 ? 0 : Math.atan2(-dx, dy);
}

type Candidate = Readonly<{ upperDirection: number; bend: number; elbow: Point }>;

function candidates(chain: ArmChain, direction: number, distance: number): Candidate[] {
  const { upper, fore, shoulder } = chain;
  const spread = acosSafe((upper * upper + distance * distance - fore * fore) / (2 * upper * distance));
  const bend = Math.PI - acosSafe((upper * upper + fore * fore - distance * distance) / (2 * upper * fore));
  return [1, -1].map((sign) => {
    const upperDirection = direction + sign * spread;
    const elbow = { x: shoulder.x - upper * Math.sin(upperDirection), y: shoulder.y + upper * Math.cos(upperDirection) };
    return { upperDirection, bend: -sign * bend, elbow };
  });
}

// Lower elbow wins ("down and outward"); on a tie, the one farther from the shoulder's vertical.
function pickElbow(chain: ArmChain, options: Candidate[]): Candidate {
  const [first, second] = options as [Candidate, Candidate];
  const drop = first.elbow.y - second.elbow.y;
  if (Math.abs(drop) > 1e-9) return drop > 0 ? first : second;
  const out = (option: Candidate) => Math.abs(option.elbow.x - chain.shoulder.x);
  return out(first) >= out(second) ? first : second;
}

export class ReachSolver {
  static solve(chain: ArmChain, target: Point): ReachSolution {
    const dx = target.x - chain.shoulder.x;
    const dy = target.y - chain.shoulder.y;
    const wanted = Math.hypot(dx, dy);
    const low = minReach(chain);
    const distance = clamp(wanted, low, armLength(chain));
    const chosen = pickElbow(chain, candidates(chain, directionOf(dx, dy), distance));
    const angles = { shoulder: -chain.turn * chosen.upperDirection * DEGREES, elbow: -chain.turn * chosen.bend * DEGREES };
    const reached = wanted >= low - 1e-9 && wanted <= armLength(chain) + 1e-9;
    return { angles, hand: HandReach.of(angles, chain), reached };
  }
}
