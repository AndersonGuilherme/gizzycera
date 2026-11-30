import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { StageFrames } from '../../../domain/stage/StageFrames.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import { plannedRun, type StageFacts } from './checkAnchors.ts';
import { estimatedRuns, type EstimatedRun } from './stageTracks.ts';

/** The run of the line and where the line starts in it (frames at 30 fps from the run start). */
export type Placed = Readonly<{ run: EstimatedRun; frames: StageFrames; start: number; end: number }>;

type Placements = Readonly<{ runs: Map<Line, EstimatedRun>; placed: Map<Line, Placed> }>;

const cache = new WeakMap<SceneLibrary, WeakMap<Project, Placements>>();

// Keyed by project and library: a Project is immutable, so what is worked out for it never goes stale.
function placementsOf(project: Project, library: SceneLibrary): Placements {
  const projects = cache.get(library) ?? new WeakMap<Project, Placements>();
  cache.set(library, projects);
  const known = projects.get(project) ?? { runs: runsByLine(project), placed: new Map<Line, Placed>() };
  projects.set(project, known);
  return known;
}

const runsByLine = (project: Project): Map<Line, EstimatedRun> =>
  new Map(estimatedRuns(project).flatMap((run) => run.lines.map((line): [Line, EstimatedRun] => [line, run])));

/** The estimated run a line belongs to (worked out once per project). */
export const runOf = (project: Project, line: Line, library: SceneLibrary): EstimatedRun | undefined => placementsOf(project, library).runs.get(line);

/** Where a line sits in its run's frames: found once per line, and the run is planned once (see `plannedRun`). */
export function placedAt(project: Project, line: Line, facts: StageFacts): Placed | undefined {
  const { runs, placed } = placementsOf(project, facts.library);
  const known = placed.get(line);
  const run = runs.get(line);
  if (known !== undefined || run === undefined) return known;
  const index = run.lines.indexOf(line);
  const at = { run, frames: plannedRun(project, run, facts), start: run.ends[index - 1] ?? 0, end: run.ends[index]! };
  placed.set(line, at);
  return at;
}
