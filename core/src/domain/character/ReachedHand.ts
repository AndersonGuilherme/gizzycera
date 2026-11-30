import type { Point } from '../script/SceneElements.ts';
import type { Posture } from '../stage/Postures.ts';
import { overriddenAngles, type RigFrame } from './ArmOverride.ts';
import { sided, type ArmSide, type BodyAnchor, type RigBody } from './BodyAnchors.ts';
import { HandReach } from './HandReach.ts';

type ArmFrame = Readonly<{ arm: ArmSide; frame: RigFrame }>;

/**
 * Where one hand is in a posture, in rig units facing right: the pose's hand with the posture's overrides of that arm
 * over it (the latest wins); none for an armless body.
 */
export function reachedHand(body: RigBody, posture: Posture, { arm, frame }: ArmFrame): Point | undefined {
  const chain = body.arms?.[arm];
  if (chain === undefined || body.armAngles === undefined) return undefined;
  const overrides = (posture.arms ?? []).filter((override) => override.arm === arm);
  const angles = overrides.reduce((current, override) => overriddenAngles(current, override, { chain, frame }), body.armAngles(posture.pose, arm));
  return HandReach.of(angles, chain);
}

const HANDS: Readonly<Partial<Record<BodyAnchor, ArmSide>>> = { [sided('hand', 'left')]: 'left', [sided('hand', 'right')]: 'right' };

/**
 * A body anchor in a posture, in rig units facing right: a hand reached by the posture's overrides when it has some,
 * else the pose's own anchor.
 */
export function bodyPoint(body: RigBody, posture: Posture, at: Readonly<{ anchor: BodyAnchor; frame: RigFrame }>): Point | undefined {
  const arm = HANDS[at.anchor];
  const reaching = arm !== undefined && (posture.arms ?? []).some((override) => override.arm === arm);
  if (reaching) return reachedHand(body, posture, { arm, frame: at.frame });
  return body.anchors(posture.pose)[at.anchor];
}
