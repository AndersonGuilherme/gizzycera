import type { CrowdShift } from '../crowd/CrowdShift.ts';
import { Beats } from '../timeline/Beats.ts';
import type { ResolvedScene, SegmentJson } from '../timeline/VideoProps.ts';
import { Fps } from '../values/Time.ts';

/** Where the run is: its segments, the timeline frame, the run frame, and how a timeline frame becomes a run frame. */
export type RunMoment = Readonly<{ segments: readonly SegmentJson[]; timelineFrame: number; runFrame: number; toRun: (timelineFrame: number) => number }>;

// The timeline frame of the last beat up to now that changed the crowd, in any segment of the run (a change carries on).
function lastCrowdBeat(segments: readonly SegmentJson[], timelineFrame: number): number | undefined {
  const frames = segments.flatMap((segment) => {
    const beat = Beats.fromJson(segment.beats).lastUntil('crowd', timelineFrame - segment.start);
    return beat === undefined ? [] : [segment.start + beat.frame];
  });
  return frames.at(-1);
}

// The scene of the run at a timeline frame, with the beats up to it.
function sceneAtTimeline(segments: readonly SegmentJson[], timelineFrame: number): ResolvedScene {
  const segment = segments.find(({ start, totalDuration }) => timelineFrame < start + totalDuration) ?? segments.at(-1)!;
  return Beats.fromJson(segment.beats).appliedUntil(segment.scene, timelineFrame - segment.start);
}

/**
 * The crowd's last change by a beat in this run: the crowd just before it (absent when it came with the beat) and the
 * seconds since, so its mood eases instead of snapping. Nothing when no beat changed the crowd (old props keep their shape).
 */
export function crowdShiftOf(moment: RunMoment): Readonly<{ crowdShift?: CrowdShift }> {
  const beat = lastCrowdBeat(moment.segments, moment.timelineFrame);
  if (beat === undefined) return {};
  const before = sceneAtTimeline(moment.segments, beat - 1);
  const from = before.type === 'scenario' ? before.crowd : undefined;
  const seconds = (moment.runFrame - moment.toRun(beat)) / Fps.DEFAULT.value();
  return { crowdShift: from === undefined ? { seconds } : { from, seconds } };
}
