import type { Project } from '../../../domain/project/Project.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { StageChanges } from '../../../domain/script/StageElements.ts';
import { stageEventsOf } from '../../../domain/stage/StageEvents.ts';
import { StageState } from '../../../domain/stage/StageState.ts';

/**
 * A scenario line with the stage it starts from, its stage changes (its own, then each beat's) and the stage it leaves.
 * `index` is its place among all the lines of the script.
 */
export type StagedLine = Readonly<{ line: Line; index: number; before: StageState; changes: readonly StageChanges[]; after: StageState }>;

type Walk = Readonly<{ stage: StageState | undefined; staged: readonly StagedLine[] }>;

/**
 * The line's own stage changes, then each beat's, leaving out the empty ones: the events the renderer folds
 * (`stageEventsOf`), in their order, without their frames.
 */
export function changesOf(line: Line): StageChanges[] {
  const beats = line.beats().map((beat) => ({ frame: 0, changes: beat as Record<string, unknown> }));
  return stageEventsOf(line, beats).map(({ changes }) => changes);
}

// A line opening a scenario starts from its scene; one opening a lesson scene clears the stage; any other inherits it.
function startOf(project: Project, line: Line, inherited: StageState | undefined): StageState | undefined {
  const scene = line.scene();
  if (scene === undefined) return inherited;
  return scene.type === 'scenario' ? StageState.of(scene, project.aspect()) : undefined;
}

function stepper(project: Project) {
  return (walk: Walk, line: Line, index: number): Walk => {
    const before = startOf(project, line, walk.stage);
    if (before === undefined) return { stage: undefined, staged: walk.staged };
    const changes = changesOf(line);
    const after = before.applyAll(changes);
    return { stage: after, staged: [...walk.staged, { line, index, before, changes, after }] };
  };
}

type Walked = Readonly<{ staged: readonly StagedLine[]; byLine: ReadonlyMap<Line, StagedLine> }>;

const cache = new WeakMap<Project, Walked>();

function walked(project: Project): Walked {
  const known = cache.get(project);
  if (known !== undefined) return known;
  const script = project.script();
  const lines = script.lines().each();
  const { staged } = lines.reduce<Walk>(stepper(project), { stage: undefined, staged: [] });
  const walk = { staged, byLine: new Map(staged.map((each) => [each.line, each])) };
  cache.set(project, walk);
  return walk;
}

/** The scenario lines of the project, each with its stage (worked out once per project). */
export function stageWalk(project: Project): StagedLine[] {
  return [...walked(project).staged];
}

/** The stage of one line of the project; `undefined` for a line not on a scenario. */
export function stagedLine(project: Project, line: Line): StagedLine | undefined {
  return walked(project).byLine.get(line);
}

/** The stage problems the line adds: all of an opening line's (its scene's too), the new ones of an inheriting line. */
export function addedProblems(staged: StagedLine): readonly string[] {
  const opening = staged.line.scene() !== undefined;
  const before = staged.before.problems();
  return staged.after.problems().slice(opening ? 0 : before.length);
}

/** One of a line's stage changes and the stage just before it (`StagedLine.before` with the earlier changes applied). */
export type StagedChange = Readonly<{ changes: StageChanges; stage: StageState }>;

/** The line's stage changes, each with the stage it applies to. */
export function stagedChanges(staged: StagedLine): StagedChange[] {
  const { list } = staged.changes.reduce<Readonly<{ stage: StageState; list: StagedChange[] }>>(
    (walk, changes) => ({ stage: walk.stage.apply(changes), list: [...walk.list, { changes, stage: walk.stage }] }),
    { stage: staged.before, list: [] },
  );
  return list;
}
