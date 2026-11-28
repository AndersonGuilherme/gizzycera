import type { Project } from '../../../domain/project/Project.ts';
import { lineSeconds } from '../../../domain/script/CameraCues.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import { stageEventsOf, type StageEventJson } from '../../../domain/stage/StageEvents.ts';
import { BeatText } from '../../../domain/timeline/BeatText.ts';
import { Fps } from '../../../domain/values/Time.ts';

const FPS = Fps.DEFAULT.value();

/**
 * A scene run as the check estimates it (it has no voice yet): its lines, its first scene, the stage events of its lines
 * and `ends[i]`, where line i ends. Frames at 30 fps from the run start.
 */
export type EstimatedRun = Readonly<{ lines: readonly Line[]; base: ScenarioScene; events: readonly StageEventJson[]; ends: readonly number[] }>;

type Open = Readonly<{ lines: Line[]; base: ScenarioScene }>;

// The beats fall at the fractions of their [span]s (in the pronunciation when it has them, as `Beats` reads them).
function beatFractions(line: Line): number[] {
  const pronunciation = line.markedPronunciation() ?? '';
  return BeatText.of(BeatText.hasBeats(pronunciation) ? pronunciation : line.text()).fractions();
}

function lineEvents(line: Line, start: number, frames: number): StageEventJson[] {
  const fractions = beatFractions(line);
  const beats = line.beats().map((beat, order) => ({ frame: Math.round((fractions[order] ?? 0) * frames), changes: beat as Record<string, unknown> }));
  return stageEventsOf(line, beats).map(({ frame, changes }) => ({ frame: start + frame, changes }));
}

function estimated(project: Project, open: Open): EstimatedRun {
  const language = project.language();
  return open.lines.reduce<EstimatedRun>((run, line) => {
    const start = run.ends.at(-1) ?? 0;
    const frames = Math.round(lineSeconds(line, language) * FPS);
    return { ...run, events: [...run.events, ...lineEvents(line, start, frames)], ends: [...run.ends, start + frames] };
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

/** The scenario runs of the project, each line as long as `lineSeconds` says (worked out once per project). */
export function estimatedRuns(project: Project): EstimatedRun[] {
  const known = cache.get(project);
  if (known !== undefined) return known;
  const script = project.script();
  const runs = grouped(script.lines().each()).flatMap((open) => (open === undefined ? [] : [estimated(project, open)]));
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
