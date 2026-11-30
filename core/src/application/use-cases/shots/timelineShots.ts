import { Framing } from '../../../domain/camera/Framing.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { cutPointsOf } from '../../../domain/shot/CutPoints.ts';
import { presetOf } from '../../../domain/shot/Pacing.ts';
import { frameShot, type ShotFit } from '../../../domain/shot/ShotFraming.ts';
import { inTightnessOrder, type FramedShot } from '../../../domain/shot/shotTightness.ts';
import type { PlannedShot, ShotInput } from '../../../domain/shot/ShotInput.ts';
import { planShots } from '../../../domain/shot/ShotPlanner.ts';
import type { ShotJson } from '../../../domain/shot/ShotType.ts';
import type { SegmentJson } from '../../../domain/timeline/VideoProps.ts';
import { SceneRuns } from '../../../domain/video/SceneRuns.ts';
import { VideoClock } from '../../../domain/video/VideoClock.ts';
import type { StageFacts } from '../check/checkAnchors.ts';
import type { LayoutDependencies } from '../check/layoutRule.ts';
import { keepOutOf, type KeepOut } from './shotKeepOut.ts';
import { lineIndexOf, namesAShot, segmentEnd, shotLinesOf, shotRunOf, type LineIndex } from './shotLines.ts';
import { eventFocusesOf, geometryOf, presenceOf, runStageOf, stageFocusesOf, type RunStage } from './shotStage.ts';

/** What planning and framing the shots reads: the text layouts (what no face may touch), the scene library and the rigs. */
export type ShotFacts = LayoutDependencies & StageFacts;
/** The built timeline: its segments and its length in frames. */
export type TimedLines = Readonly<{ segments: readonly SegmentJson[]; totalFrames: number }>;

/** What framing a planned shot reads: the project in its aspect, the facts, the run stages, the lines and the keep-out. */
type Framer = Readonly<{ project: Project; facts: ShotFacts; stages: readonly RunStage[]; lines: LineIndex; keepOut: KeepOut }>;

/** Framings closer than this are the same framing. */
const FRAMING_STEP = 1e4;
const rounded = (value: number): number => Math.round(value * FRAMING_STEP) / FRAMING_STEP || 0;

function inputOf(project: Project, timed: TimedLines, framer: Framer): ShotInput {
  const { stages, lines } = framer;
  const characters = new Set(project.cast().each().map((character) => character.id().text()));
  const clock = VideoClock.of(timed.totalFrames);
  const preset = presetOf(project.pacing(), project.motion());
  return {
    runs: stages.map(({ run }) => shotRunOf(run, lines)),
    lines: stages.flatMap(({ run }) => shotLinesOf(run, lines)),
    points: cutPointsOf(timed.segments),
    focuses: stages.flatMap((stage) => [...stageFocusesOf(stage, clock, characters), ...eventFocusesOf(stage.run)]),
    ...(preset === undefined ? {} : { preset }),
    present: presenceOf(stages, project.aspect().width()),
  };
}

/** A planned shot and where it ends. */
type ShotSpan = Pick<FramedShot, 'shot' | 'to'>;
const WIDE: ShotFit = { framing: Framing.neutral(), fell: false };

/**
 * How a shot spanning `[shot.from, to)` frames (zoomed at most `cap`): from the geometry at its first, middle and last
 * frame, kept clear of the text of every line it spans. A wide shot is the neutral framing (it reads nothing).
 */
function fitOf(framer: Framer, { shot, to }: ShotSpan, cap?: number): ShotFit {
  if (shot.type === 'wide') return WIDE;
  const stage = framer.stages.find(({ from, to: end }) => from <= shot.from && shot.from < end)!;
  const spanned = stage.run.segments.filter((segment) => segment.start < to && shot.from < segmentEnd(segment));
  const keepOut = framer.keepOut(spanned.map(({ lineId }) => framer.lines.get(lineId)!), framer.lines.get(stage.run.segments[0]!.lineId)!);
  const samples = [shot.from, Math.floor((shot.from + to - 1) / 2), to - 1];
  const capped = cap === undefined ? shot : { ...shot, cap };
  return frameShot(capped, geometryOf(framer.facts, stage, samples), { aspect: framer.project.aspect(), keepOut });
}

function jsonOf({ shot, fit: { framing } }: FramedShot): ShotJson {
  const who = shot.who.length === 0 ? {} : { who: [...shot.who] };
  return { from: shot.from, sceneKey: shot.sceneKey, type: shot.type, ...who, framing: { zoom: rounded(framing.zoom), x: rounded(framing.x), y: rounded(framing.y) } };
}

/** Where each planned shot ends: the next shot of its run, else its run's end. */
function endOf(framer: Framer, shots: readonly PlannedShot[], index: number): number {
  const [shot, next] = [shots[index]!, shots[index + 1]];
  if (next !== undefined && next.sceneKey === shot.sceneKey) return next.from;
  return framer.stages.find(({ run }) => run.key === shot.sceneKey)!.to;
}

const sameFraming = (left: ShotJson | undefined, { sceneKey, framing }: ShotJson): boolean =>
  left?.sceneKey === sceneKey && left.framing.zoom === framing.zoom && left.framing.x === framing.x && left.framing.y === framing.y;

/** Consecutive shots of a run that frame the same way are one shot. */
const merged = (shots: readonly ShotJson[]): ShotJson[] => shots.filter((shot, index) => !sameFraming(shots[index - 1], shot));

/**
 * The video's shots, planned and framed once per build in the project's aspect: none when the project does not cut by
 * itself (`calm`) and no line or beat names a shot.
 */
export function timelineShots(project: Project, timed: TimedLines, facts: ShotFacts): ShotJson[] {
  const script = project.script().lines().each();
  if (presetOf(project.pacing(), project.motion()) === undefined && !script.some(namesAShot)) return [];
  const clock = VideoClock.of(timed.totalFrames);
  const runs = SceneRuns.of(timed, clock).each().filter((run) => run.track !== undefined);
  const stages = runs.map((run) => runStageOf({ project, facts, clock }, run));
  const framer: Framer = { project, facts, stages, lines: lineIndexOf(script), keepOut: keepOutOf(project, facts) };
  const planned = planShots(inputOf(project, timed, framer));
  const fits = planned.map((shot, index) => ({ shot, to: endOf(framer, planned, index) })).map((span) => ({ ...span, fit: fitOf(framer, span) }));
  return merged(inTightnessOrder(fits, (span, cap) => fitOf(framer, span, cap)).map(jsonOf));
}

/** The `shots` of the video props: only with the shot facts and when the video has shots (older props stay as they were). */
export function shotsOf(project: Project, timed: TimedLines, facts: ShotFacts | undefined): Readonly<{ shots?: ShotJson[] }> {
  const shots = facts === undefined ? [] : timelineShots(project, timed, facts);
  return shots.length === 0 ? {} : { shots };
}
