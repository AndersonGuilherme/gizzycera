import type { PoseChange } from '../stage/Postures.ts';
import { stateInSegment } from '../timeline/StateInSegment.ts';
import type { SegmentJson } from '../timeline/VideoProps.ts';

/** The poses of one segment's characters: each one's pose at the segment start, then each pose beat that changes it. */
function segmentPoses(segment: SegmentJson, toRun: (timelineFrame: number) => number): PoseChange[] {
  const beats = (segment.beats ?? []).filter((beat) => beat.changes.pose !== undefined).map((beat) => beat.frame);
  return Object.keys(segment.states).flatMap((character) => {
    const poses = [0, ...beats].flatMap((relative) => {
      const pose = stateInSegment({ segment, id: character, relative })?.pose;
      return pose === undefined ? [] : [{ frame: toRun(segment.start + relative), character, pose }];
    });
    return poses.filter((change, index) => index === 0 || change.pose !== poses[index - 1]!.pose);
  });
}

/** Each character's poses over a scene run, as its lines and beats set them, in run frames (`toRun` maps timeline frames). */
export function runPoses(segments: readonly SegmentJson[], toRun: (timelineFrame: number) => number): PoseChange[] {
  return segments.flatMap((segment) => segmentPoses(segment, toRun));
}
