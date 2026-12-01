import { POSES } from '../../../domain/cast/PoseAndExpression.ts';
import type { QuadrupedPose } from '../../../domain/character/gait/QuadrupedGait.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { cornersOf, extentOf, hungPoints, lifted, outlinePoints, turnedPoints, type Extent } from '../animals/drawnBounds.ts';
import type { QuadrupedDesign } from './designs/QuadrupedDesign.ts';
import { quadrupedPoseAt } from './quadrupedPoses.ts';

/** Where the far legs stand, from the near ones: a little behind and higher, so they peek out behind the near legs. */
export const FAR_LEGS = { x: -16, y: -4 } as const;

// Over one idle cycle (0.5 Hz) every 1/30 s: every step, hop, tail sway and breath a gait shows.
const SECONDS = Array.from({ length: 60 }, (_empty, index) => index / 30);

const farOf = (joint: Point): Point => ({ x: joint.x + FAR_LEGS.x, y: joint.y + FAR_LEGS.y });

// The four legs hanging from their joints, each turned by its own angle (near front, far front, near back, far back).
function legPoints(design: QuadrupedDesign, legs: QuadrupedPose['legs']): Point[] {
  const { shoulder, hip } = design.joints;
  const joints = [shoulder, farOf(shoulder), hip, farOf(hip)];
  return joints.flatMap((joint, index) => hungPoints(index < 2 ? design.legs.front : design.legs.back, joint, { angle: legs[index]! }));
}

// The head turned at the neck: the head, its ears, the muzzle and the whiskers.
function headPoints(design: QuadrupedDesign, tilt: number): Point[] {
  const parts = [design.headPath, ...design.ears, ...(design.muzzle ? [design.muzzle] : []), ...(design.whiskers ?? [])];
  return turnedPoints(parts, design.joints.neck, tilt);
}

/**
 * The outline points of a four-legged animal in this pose, in rig units, as the rig draws it: the legs turned at their
 * joints, the tail at its base, the body, and the head at the neck, all lifted by the body's rise or crouch.
 */
export function drawnPoints(design: QuadrupedDesign, pose: QuadrupedPose): Point[] {
  const tail = turnedPoints([design.tail], design.joints.tailBase, pose.tail);
  const parts = [...legPoints(design, pose.legs), ...tail, ...outlinePoints(design.body), ...headPoints(design, pose.headTilt)];
  return lifted(parts, pose.bodyY);
}

/**
 * How far the animal reaches in any pose, standing or on its way (its `travel`: a cat walks, a bunny hops), its head box
 * (the head as it tilts and lifts) included.
 */
export function reachOf(design: QuadrupedDesign): Extent {
  const motions = [undefined, design.travel] as const;
  const moments = POSES.flatMap((pose) => motions.flatMap((motion) => SECONDS.map((seconds) => drawnPoints(design, quadrupedPoseAt(pose, motion, { seconds })))));
  return extentOf([...moments, cornersOf(design.headBox)]);
}
