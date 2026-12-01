import { crowdPoseAt, type CrowdMoment, type CrowdPose } from './CrowdCycle.ts';
import type { CrowdFigure } from './CrowdLayout.ts';
import type { CrowdJson } from './CrowdPresets.ts';

/** A mood change (a beat that changes the crowd) eases over this long instead of snapping. */
export const CROWD_EASE = { seconds: 0.4 } as const;

/** The last change of the crowd by a beat: the crowd before it (none: it came with the beat) and the seconds since. */
export type CrowdShift = Readonly<{ from?: CrowdJson; seconds: number }>;

/** The moment, and the crowd's last change when a beat changed it. */
export type CrowdShiftMoment = CrowdMoment & Readonly<{ shift?: CrowdShift }>;

const FIELDS = ['headTilt', 'headDown', 'bodyY', 'arms', 'clap', 'point', 'sit', 'smile'] as const;

// Smoothstep over the ease: it leaves the old pose and lands on the new one without a jolt.
function eased(seconds: number): number {
  const share = Math.min(1, Math.max(0, seconds / CROWD_EASE.seconds));
  return share * share * (3 - 2 * share);
}

const blend = (from: CrowdPose, to: CrowdPose, share: number): CrowdPose =>
  Object.fromEntries(FIELDS.map((field) => [field, from[field] * (1 - share) + to[field] * share])) as CrowdPose;

/** The pose now: the crowd's own pose, eased from the pose of the crowd before the last change (or its calm pose). */
export function crowdPoseNow(crowd: CrowdJson, figure: CrowdFigure, moment: CrowdShiftMoment): CrowdPose {
  const to = crowdPoseAt(crowd, figure, moment);
  if (moment.shift === undefined) return to;
  const from = crowdPoseAt(moment.shift.from ?? { preset: crowd.preset }, figure, moment);
  return blend(from, to, eased(moment.shift.seconds));
}
