import type { Project } from '../../../domain/project/Project.ts';
import { lineSeconds } from '../../../domain/script/CameraCues.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import { stageEventsOf, type StageEventJson } from '../../../domain/stage/StageEvents.ts';
import { BeatText } from '../../../domain/timeline/BeatText.ts';
import { linePauseOf, pauseAfter } from '../../../domain/timeline/LinePause.ts';
import { lineHold } from '../../../domain/timeline/ReadingHold.ts';
import { Fps } from '../../../domain/values/Time.ts';

const FPS = Fps.DEFAULT.value();

/**
 * A scene run as the check estimates it, before the voices exist: its lines, its first scene, the stage events of its
 * lines and `ends[i]`, where line i ends (its words at `lineSeconds`, then its hold and the pause after it, as the
 * timeline places them). Frames at 30 fps from the run start.
 */
export type EstimatedRun = Readonly<{ lines: readonly Line[]; base: ScenarioScene; events: readonly StageEventJson[]; ends: readonly number[] }>;

type Open = Readonly<{ lines: Line[]; base: ScenarioScene }>;

// The beats fall at the fractions of their [span]s (in the pronunciation when it has them, as `Beats` reads them).
export function beatFractions(line: Line): number[] {
  const pronunciation = line.markedPronunciation() ?? '';
  return BeatText.of(BeatText.hasBeats(pronunciation) ? pronunciation : line.text()).fractions();
}

/** A line's spoken frames (where its beats fall) and its whole length with its hold and the pause after it. */
type Timing = Readonly<{ spoken: number; total: number }>;

/** Where each beat of the line falls, `start` being where the line starts: only over its spoken part. */
function beatsAt(line: Line, start: number, spoken: number): number[] {
  const fractions = beatFractions(line);
  return line.beats().map((_beat, order) => start + Math.round((fractions[order] ?? 0) * spoken));
}

function lineEvents(line: Line, start: number, spoken: number): StageEventJson[] {
  const frames = beatsAt(line, 0, spoken);
  const beats = line.beats().map((beat, order) => ({ frame: frames[order]!, changes: beat as Record<string, unknown> }));
  return stageEventsOf(line, beats).map(({ frame, changes }) => ({ frame: start + frame, changes }));
}

// As `BuildTimeline` and `LineSegment` time it: the words, the hold of a line that opens its scene, then the pause.
function timings(project: Project, lines: readonly Line[]): Map<Line, Timing> {
  const [language, linePause] = [project.language(), linePauseOf(project.voice().linePause, project.audience())];
  return new Map(lines.map((line, index) => {
    const words = lineSeconds(line, language);
    const hold = lineHold(line, line.scene(), language)?.seconds ?? 0;
    const pause = pauseAfter(line, { linePause, nextOpensScene: lines[index + 1]?.scene() !== undefined });
    return [line, { spoken: Math.round(words * FPS), total: Math.round((words + hold + pause) * FPS) }];
  }));
}

function estimated(open: Open, timed: ReadonlyMap<Line, Timing>): EstimatedRun {
  return open.lines.reduce<EstimatedRun>((run, line) => {
    const start = run.ends.at(-1) ?? 0;
    const { spoken, total } = timed.get(line)!;
    return { ...run, events: [...run.events, ...lineEvents(line, start, spoken)], ends: [...run.ends, start + total] };
  }, { lines: open.lines, base: open.base, events: [], ends: [] });
}

// A line opening a scene starts a run (none for a lesson scene); any other line joins the run on screen.
function grouped(lines: readonly Line[]): Array<Open | undefined> {
  return lines.reduce<Array<Open | undefined>>((runs, line) => {
    const scene = line.scene();
    if (scene !== undefined) return [...runs, scene.type === 'scenario' ? { lines: [line], base: scene } : undefined];
    runs.at(-1)?.lines.push(line);
    return runs;
  }, []);
}

const cache = new WeakMap<Project, EstimatedRun[]>();

/** The scenario runs of the project, estimated before the voices exist (worked out once per project). */
export function estimatedRuns(project: Project): EstimatedRun[] {
  const known = cache.get(project);
  if (known !== undefined) return known;
  const script = project.script();
  const lines = script.lines().each();
  const timed = timings(project, lines);
  const runs = grouped(lines).flatMap((open) => (open === undefined ? [] : [estimated(open, timed)]));
  cache.set(project, runs);
  return runs;
}

/** The line on screen at `frame` of the run (the last one after its end). */
export function lineAt(run: EstimatedRun, frame: number): Line {
  const index = run.ends.findIndex((end) => frame < end);
  return run.lines[index === -1 ? run.lines.length - 1 : index]!;
}

/** Whether another scene comes after the run (the last run is not cut: the video ends with its tail). */
export function isFollowed(project: Project, run: EstimatedRun): boolean {
  const script = project.script();
  const lines = script.lines().each();
  return lines.indexOf(run.lines.at(-1)!) < lines.length - 1;
}

/** The frames where the beats of the run's line `index` fall. */
export function beatFramesOf(project: Project, run: EstimatedRun, index: number): number[] {
  const line = run.lines[index]!;
  return beatsAt(line, run.ends[index - 1] ?? 0, Math.round(lineSeconds(line, project.language()) * FPS));
}
