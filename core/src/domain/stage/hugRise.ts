import { sided, type ArmSide } from '../character/BodyAnchors.ts';
import type { HugArms, HugPose } from '../character/HugPoses.ts';
import type { Point } from '../script/SceneElements.ts';
import { riseFor } from './contactRise.ts';
import type { Partner } from './highFivePlans.ts';
import type { Posture } from './Postures.ts';
import type { Moment } from './stageLayout.ts';

const SIDES: readonly ArmSide[] = ['left', 'right'];
// The drawn hand's fastest step over its average one along the straight way into the hug (1.31 measured on two Gizzy
// rigs: the arm swings along an arc while the angles ease), with some room.
const HUG_PEAK = 1.5;

const apart = (one: Point | undefined, other: Point | undefined): number =>
  one === undefined || other === undefined ? 0 : Math.hypot(one.x - other.x, one.y - other.y);

/** The longest way (px) one of the partner's hands goes from its pose to its side of the hug. */
function wayOf(moment: Moment, partner: Partner, arms: HugArms): number {
  const posture: Posture = { pose: moment.where.poseOf(partner.id), side: partner.side };
  const hugging: Posture = { ...posture, arms: SIDES.map((arm) => ({ arm, blend: 1, hand: 'open', angles: arms[arm] })) };
  const handOf = (arm: ArmSide, how: Posture) => moment.where.context.bodyOf?.(partner.id, how)?.anchor(sided('hand', arm));
  return Math.max(...SIDES.map((arm) => apart(handOf(arm, posture), handOf(arm, hugging))));
}

/**
 * The frames a hug's arms ease on (and off) over: `REACH_SECONDS`, or longer when a hand's way into the paired pose is
 * too long for the W5 travel cap (a narrow 9:16 frame has a lower one).
 */
export function hugRiseOf(moment: Moment, [front, back]: readonly [Partner, Partner], pose: HugPose): number {
  return riseFor(moment, Math.max(wayOf(moment, front, pose.front), wayOf(moment, back, pose.back)), HUG_PEAK);
}
