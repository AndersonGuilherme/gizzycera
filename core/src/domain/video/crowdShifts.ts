import { isCrowd } from '../crowd/CrowdPresets.ts';
import type { CrowdShift } from '../crowd/CrowdShift.ts';
import type { Rectangle } from '../layout/Box.ts';
import { scenarioBoxes } from '../layout/scenarioLayout.ts';
import { Beats } from '../timeline/Beats.ts';
import type { ResolvedScene, SegmentJson } from '../timeline/VideoProps.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { Fps } from '../values/Time.ts';

/** Where the run is: its segments, the timeline frame, the run frame, and how a timeline frame becomes a run frame. */
export type RunMoment = Readonly<{ segments: readonly SegmentJson[]; timelineFrame: number; runFrame: number; toRun: (timelineFrame: number) => number }>;

const changesCrowd = (segment: SegmentJson): boolean => segment.beats.some(({ changes }) => changes.crowd !== undefined);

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
 * The crowd's last change by a beat in this run: the crowd just before it (absent when there was none to draw) and the
 * seconds since, so its mood eases instead of snapping. Nothing when no beat changed the crowd (old props keep their shape).
 */
export function crowdShiftOf(moment: RunMoment): Readonly<{ crowdShift?: CrowdShift }> {
  if (!moment.segments.some(changesCrowd)) return {};
  const beat = lastCrowdBeat(moment.segments, moment.timelineFrame);
  if (beat === undefined) return {};
  const before = sceneAtTimeline(moment.segments, beat - 1);
  const from = before.type === 'scenario' && isCrowd(before.crowd) ? before.crowd : undefined;
  const seconds = (moment.runFrame - moment.toRun(beat)) / Fps.DEFAULT.value();
  return { crowdShift: from === undefined ? { seconds } : { from, seconds } };
}

// Every state of the run: each segment's scene and the scene after each of its beats.
const statesOf = (segments: readonly SegmentJson[]): ResolvedScene[] =>
  segments.flatMap(({ scene, beats }) => [scene, ...beats.map(({ frame }) => Beats.fromJson(beats).appliedUntil(scene, frame))]);

/**
 * What a run's crowd keeps clear of: the HUD, big text and screen boxes of every state the run shows, so no extra pops
 * in or out when a beat shows a text. Nothing when no state of the run has a crowd.
 */
export function crowdClearOf(segments: readonly SegmentJson[], aspect: AspectRatio): readonly Rectangle[] | undefined {
  const states = statesOf(segments).flatMap((scene) => (scene.type === 'scenario' ? [scene] : []));
  if (!states.some((scene) => isCrowd(scene.crowd))) return undefined;
  const boxes = states.flatMap((scene) => scenarioBoxes(scene, aspect).rectangles());
  return [...new Map(boxes.map((box) => [JSON.stringify(box), box])).values()];
}
