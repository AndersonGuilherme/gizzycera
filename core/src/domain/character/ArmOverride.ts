import type { Point } from '../script/SceneElements.ts';
import type { Arm, ArmPose, Hand } from './ArmGeometry.ts';
import type { ArmSide } from './BodyAnchors.ts';
import type { ArmChain, JointAngles } from './HandReach.ts';
import type { LiaArm, LiaPose } from './LiaStyleGeometry.ts';
import { ReachSolver } from './ReachSolver.ts';

/**
 * One arm taken off its pose by the stage, `blend` (already eased) of the way from the pose to the override: a reach
 * `toward` a target (px offset from the character's feet, in screen axes; `extend` scales the shoulder→target distance
 * by `1 + extend`, so a poke goes past it), or fixed `angles` in the chain's convention. `hand`, `wrist` and `inFront`
 * are how the overridden arm draws; `follow` is the character whose body offset the target moves with.
 */
export type ArmOverride = Readonly<
  { arm: ArmSide; blend: number; hand: Hand; wrist?: number; inFront?: boolean; follow?: string } &
  ({ toward: Point; extend?: number } | { angles: JointAngles })
>;

/** Where a rig draws on screen: its feet in rig units, px per rig unit and the side it faces. */
export type RigFrame = Readonly<{ feet: Point; unit: number; side: -1 | 1 }>;

type Chains = Readonly<Record<ArmSide, ArmChain>>;
type ChainFrame = Readonly<{ chain: ArmChain; frame: RigFrame }>;

/** The rig point (facing right) a screen offset from the feet lands on: a character facing left draws mirrored. */
export function rigTarget(toward: Point, frame: RigFrame): Point {
  return { x: frame.feet.x + (toward.x * frame.side) / frame.unit, y: frame.feet.y + toward.y / frame.unit };
}

function extended(target: Point, shoulder: Point, extend: number): Point {
  return { x: shoulder.x + (target.x - shoulder.x) * (1 + extend), y: shoulder.y + (target.y - shoulder.y) * (1 + extend) };
}

// The angles the override aims at; the solver assumes an unforeshortened upper arm, so a reach draws with 1.
function aimed(override: ArmOverride, { chain, frame }: ChainFrame): Required<JointAngles> {
  if ('angles' in override) return { foreshortening: 1, ...override.angles };
  const target = extended(rigTarget(override.toward, frame), chain.shoulder, override.extend ?? 0);
  return { ...ReachSolver.solve(chain, target).angles, foreshortening: 1 };
}

const mix = (from: number, to: number, blend: number): number => from + (to - from) * blend;

/** The arm's angles `blend` of the way from the pose's to the override's (the pose's own at blend 0). */
export function overriddenAngles(base: JointAngles, override: ArmOverride, rig: ChainFrame): JointAngles {
  if (override.blend <= 0) return base;
  const aim = aimed(override, rig);
  const { blend } = override;
  const foreshortening = mix(base.foreshortening ?? 1, aim.foreshortening, blend);
  return { shoulder: mix(base.shoulder, aim.shoulder, blend), elbow: mix(base.elbow, aim.elbow, blend), foreshortening };
}

const overridesOf = (overrides: readonly ArmOverride[], side: ArmSide) => overrides.filter(({ arm }) => arm === side);

// The hand shape and the front layer swap halfway through the blend; the wrist turns along with it.
function gizzyArm(base: Arm, override: ArmOverride, rig: ChainFrame): Arm {
  if (override.blend <= 0) return base;
  const { shoulder, elbow, foreshortening = 1 } = overriddenAngles(base, override, rig);
  const late = override.blend >= 0.5;
  const shape = late ? { hand: override.hand, inFront: override.inFront ?? base.inFront } : {};
  return { ...base, shoulder, elbow, foreshortening, wrist: mix(base.wrist, override.wrist ?? base.wrist, override.blend), ...shape };
}

/** The Gizzy pose with each override over its arm (the latest wins); the base pose itself without overrides. */
export function overriddenArmPose(base: ArmPose, overrides: readonly ArmOverride[], rig: Readonly<{ chains: Chains; frame: RigFrame }>): ArmPose {
  if (overrides.length === 0) return base;
  const armOf = (side: ArmSide): Arm =>
    overridesOf(overrides, side).reduce((arm, override) => gizzyArm(arm, override, { chain: rig.chains[side], frame: rig.frame }), base[side]);
  return { ...base, left: armOf('left'), right: armOf('right') };
}

type LiaRig = Readonly<{ chains: Chains; rest: Readonly<Record<ArmSide, number>>; frame: RigFrame }>;

// The lia-style angles sit on top of each shoulder's rest angle, the chain's include it.
function liaArm(base: LiaArm, override: ArmOverride, rig: ChainFrame & Readonly<{ rest: number }>): LiaArm {
  if (override.blend <= 0) return base;
  const angles = overriddenAngles({ shoulder: base.shoulder + rig.rest, elbow: base.elbow }, override, rig);
  const inFront = override.blend >= 0.5 ? (override.inFront ?? base.inFront) : base.inFront;
  return { shoulder: angles.shoulder - rig.rest, elbow: angles.elbow, inFront };
}

/** The lia-style pose with each override over its arm (the latest wins); the base pose itself without overrides. */
export function overriddenLiaPose(base: LiaPose, overrides: readonly ArmOverride[], rig: LiaRig): LiaPose {
  if (overrides.length === 0) return base;
  const armOf = (side: ArmSide): LiaArm => overridesOf(overrides, side)
    .reduce((arm, override) => liaArm(arm, override, { chain: rig.chains[side], frame: rig.frame, rest: rig.rest[side] }), base[side]);
  return { ...base, left: armOf('left'), right: armOf('right') };
}
