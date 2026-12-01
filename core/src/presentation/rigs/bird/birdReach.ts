import { POSES } from '../../../domain/cast/PoseAndExpression.ts';
import type { BirdPose } from '../../../domain/character/gait/BirdGait.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { cornersOf, extentOf, hungPoints, lifted, outlinePoints, turnedPoints, type Extent } from '../animals/drawnBounds.ts';
import { birdPoseAt, isFlying, wingsOf } from './birdPoses.ts';
import type { BirdDesign } from './designs/BirdDesign.ts';

/** Where the far wing turns from, against the near one: a little behind and higher, so it shows above the back. */
export const FAR_WING = { x: -12, y: -6 } as const;
/** How far the legs swing back, tucked, in flight. */
export const TUCK = 60;

const MOTIONS = [undefined, 'hop', 'fly'] as const;
// Over one perched cycle (0.4 Hz) every 1/30 s: every peck, hop, wing beat, tail flick and breath a gait shows.
const SECONDS = Array.from({ length: 75 }, (_empty, index) => index / 30);

// Both wings at their turns and size, from the shoulder (the far one a little behind and higher).
function wingPoints(design: BirdDesign, pose: BirdPose, flying: boolean): Point[] {
  const { near, far, scale } = wingsOf(pose.wing, flying);
  const { shoulder } = design.joints;
  const behind = { x: shoulder.x + FAR_WING.x, y: shoulder.y + FAR_WING.y };
  return [...hungPoints(design.wing, shoulder, { angle: near, scale }), ...hungPoints(design.wing, behind, { angle: far, scale })];
}

/**
 * The outline points of a bird in this pose, in rig units, as the rig draws it: the wings turned at the shoulder, the tail
 * at its base, the legs at the hips (tucked in flight), the body, and the head with its crest at the neck, all lifted by
 * the body's rise.
 */
export function drawnPoints(design: BirdDesign, pose: BirdPose, flying: boolean): Point[] {
  const legs = design.joints.hips.flatMap((hip) => hungPoints(design.leg, hip, { angle: flying ? TUCK : 0 }));
  const tail = turnedPoints([design.tail], design.joints.tailBase, pose.tail);
  const head = turnedPoints([design.headPath, ...design.crest], design.joints.neck, pose.headTilt);
  return lifted([...wingPoints(design, pose, flying), ...tail, ...legs, ...outlinePoints(design.body), ...head], pose.bodyY);
}

/** How far the bird reaches in any pose and gait moment, its head box (the head with its beak, tilted and lifted) included. */
export function reachOf(design: BirdDesign): Extent {
  const moments = POSES.flatMap((pose) => MOTIONS.flatMap((motion) => SECONDS.map((seconds) => drawnPoints(design, birdPoseAt(pose, motion, { seconds }), isFlying(motion)))));
  return extentOf([...moments, cornersOf(design.headBox)]);
}
