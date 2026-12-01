import { Beats } from '../timeline/Beats.ts';
import type { ResolvedScene, SegmentJson } from '../timeline/VideoProps.ts';
import type { CameraClock } from '../camera/CameraPace.ts';
import type { StageEventJson } from '../stage/StageEvents.ts';
import type { StageTrack } from '../stage/StageTrack.ts';
import type { VideoClock } from './VideoClock.ts';
import { runPoses } from './runPoses.ts';
import { crowdClearOf, crowdShiftOf } from './crowdShifts.ts';
import type { Rectangle } from '../layout/Box.ts';
import { AspectRatio } from '../values/AspectRatio.ts';
import type { CrowdShift } from '../crowd/CrowdShift.ts';

/**
 * Consecutive segments on the same scene (same `sceneKey`), in video frames: the scene component lives this long. A
 * scenario run has its stage track (first scene, events and poses), built once so every frame hands over the same one.
 */
export type SceneRun = Readonly<{
  key: number; from: number; duration: number; segments: readonly SegmentJson[]; track?: Omit<StageTrack, 'frame'>; crowdClear?: readonly Rectangle[];
}>;

/**
 * A scene in a frame: the fields with the beats up to that frame, `changedAt` (frame from the run start of the last beat
 * that changed a scene field; 0 when none did), `progress` (0 at the run start, 1 at its last frame) and the timeline
 * frame (for the character states) and the chapter of the segment on screen.
 */
/**
 * `speaker`: who says the line on screen; `camera`: the clock of the camera since it was set (run start or a beat);
 * `stage`: only in a scenario run, from the run's first scene with the events of all its segments; `crowdShift`: only
 * once a beat changed the scene's crowd (its mood eases from the crowd before); `crowdClear`: only in a run with a crowd,
 * the boxes its extras keep clear of (every HUD and big text of the run).
 */
export type SceneOnScreen = Readonly<{
  scene: ResolvedScene; changedAt: number; progress: number; timelineFrame: number; chapter: number; speaker: string; camera: CameraClock; stage?: StageTrack;
  crowdShift?: CrowdShift; crowdClear?: readonly Rectangle[];
}>;

function groupByKey(segments: readonly SegmentJson[]): SegmentJson[][] {
  return segments.reduce<SegmentJson[][]>((groups, segment) => {
    const last = groups.at(-1);
    if (last && last[0]!.sceneKey === segment.sceneKey) return [...groups.slice(0, -1), [...last, segment]];
    return [...groups, [segment]];
  }, []);
}

// The segment that contains the timeline frame; after the end of the run, its last one.
function segmentAt(run: SceneRun, timelineFrame: number): SegmentJson {
  const found = run.segments.find((segment) => timelineFrame < segment.start + segment.totalDuration);
  return found ?? run.segments.at(-1)!;
}

function lastChange(segment: SegmentJson, timelineFrame: number): number | undefined {
  const beats = Beats.fromJson(segment.beats);
  const relative = beats.lastSceneChangeUntil(timelineFrame - segment.start);
  return relative === undefined ? undefined : segment.start + relative;
}

function lastCameraChange(segment: SegmentJson, timelineFrame: number): number | undefined {
  const beats = Beats.fromJson(segment.beats);
  const beat = beats.lastUntil('camera', timelineFrame - segment.start);
  return beat === undefined ? undefined : segment.start + beat.frame;
}

// A segment's events in run frames: `clock.toVideo(segment.start + event.frame) − run.from`.
function runEvents(run: SceneRun, clock: VideoClock): StageEventJson[] {
  return run.segments.flatMap((segment) =>
    (segment.events ?? []).map(({ frame, changes }) => ({ frame: clock.toVideo(segment.start + frame) - run.from, changes })));
}

// Where each segment's line ends in run frames: `clock.toVideo(segment.start + segment.totalDuration) − run.from`.
const runEnds = (run: SceneRun, clock: VideoClock): number[] =>
  run.segments.map((segment) => clock.toVideo(segment.start + segment.totalDuration) - run.from);

// The event fields that plan a contact: only a run with one needs its lines' ends (a run without keeps its earlier track).
const CONTACTS = ['touch', 'highFive', 'holdHands', 'release', 'hug'] as const;
const touches = (events: readonly StageEventJson[]): boolean => events.some(({ changes }) => CONTACTS.some((field) => changes[field] !== undefined));

function trackOf(run: SceneRun, clock: VideoClock): Readonly<{ track?: Omit<StageTrack, 'frame'> }> {
  const base = run.segments[0]!.scene;
  if (base.type !== 'scenario') return {};
  const [poses, events] = [runPoses(run.segments, (frame) => clock.toVideo(frame) - run.from), runEvents(run, clock)];
  return { track: { base, events, poses, ...(touches(events) && { ends: runEnds(run, clock) }) } };
}

const stageOf = (run: SceneRun, frame: number): Readonly<{ stage?: StageTrack }> => (run.track === undefined ? {} : { stage: { ...run.track, frame } });

// A run with a crowd keeps the list of what its extras keep clear of (planned once, the same list every frame); without
// the frame size (the shot planner) there is none.
function clearOf(segments: readonly SegmentJson[], aspect: AspectRatio | undefined): Readonly<{ crowdClear?: readonly Rectangle[] }> {
  const crowdClear = aspect && crowdClearOf(segments, aspect);
  return crowdClear === undefined ? {} : { crowdClear };
}

type ChangeFinder = (segment: SegmentJson, timelineFrame: number) => number | undefined;

/** The scenes of the video, one after the other: the first takes the lead-in, the last one the tail. */
// Who says the line on screen: no one on a silent line (no name tag lights up).
const speakerOf = (segment: SegmentJson): string => (segment.silent ? '' : segment.speaker);

export class SceneRuns {
  readonly #runs: readonly SceneRun[];
  readonly #clock: VideoClock;

  private constructor(runs: readonly SceneRun[], clock: VideoClock) {
    this.#runs = runs;
    this.#clock = clock;
  }

  static of(props: Readonly<{ segments: readonly SegmentJson[]; width?: number; height?: number }>, clock: VideoClock): SceneRuns {
    const groups = groupByKey(props.segments);
    const aspect = props.width && props.height ? AspectRatio.ofSize(props.width, props.height) : undefined;
    const runs = groups.map((segments, index) => {
      const from = index === 0 ? 0 : clock.toVideo(segments[0]!.start);
      const last = segments.at(-1)!;
      const to = index === groups.length - 1 ? clock.durationInFrames() : clock.toVideo(last.start + last.totalDuration);
      const run = { key: segments[0]!.sceneKey, from, duration: to - from, segments };
      return { ...run, ...trackOf(run, clock), ...clearOf(segments, aspect) };
    });
    return new SceneRuns(runs, clock);
  }

  each(): readonly SceneRun[] {
    return this.#runs;
  }

  /** The scene of `run` in `frame` (counted from the run start, as its component sees it). */
  sceneAt(run: SceneRun, frame: number): SceneOnScreen {
    const timelineFrame = this.#clock.toTimeline(run.from + frame);
    const segment = segmentAt(run, timelineFrame);
    const beats = Beats.fromJson(segment.beats);
    const scene = beats.appliedUntil(segment.scene, timelineFrame - segment.start);
    const progress = run.duration > 1 ? frame / (run.duration - 1) : 0;
    const cameraSet = this.#changedAt(run, timelineFrame, lastCameraChange);
    const camera = { frame: frame - cameraSet, frames: run.duration - cameraSet };
    const changedAt = this.#changedAt(run, timelineFrame, lastChange);
    const crowd = crowdShiftOf({ segments: run.segments, timelineFrame, runFrame: frame, toRun: (at) => this.#clock.toVideo(at) - run.from });
    return { scene, changedAt, progress, timelineFrame, chapter: segment.chapter, speaker: speakerOf(segment), camera, ...stageOf(run, frame), ...crowd, ...(run.crowdClear && { crowdClear: run.crowdClear }) };
  }

  // The beats of the run's segments up to the frame; the changes of an earlier segment carry on (its scene was inherited).
  #changedAt(run: SceneRun, timelineFrame: number, find: ChangeFinder): number {
    const changes = run.segments.flatMap((segment) => find(segment, timelineFrame) ?? []);
    const last = changes.at(-1);
    return last === undefined ? 0 : Math.max(0, this.#clock.toVideo(last) - run.from);
  }
}
