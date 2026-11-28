import type { Project } from '../../../domain/project/Project.ts';
import type { Beat, Line } from '../../../domain/script/Line.ts';
import { STAGE_CHANGE_FIELDS, type StageChanges } from '../../../domain/script/StageElements.ts';
import { StageState } from '../../../domain/stage/StageState.ts';

/**
 * A scenario line with the stage it starts from, its stage changes (its own, then each beat's) and the stage it leaves.
 * `index` is its place among all the lines of the script.
 */
export type StagedLine = Readonly<{ line: Line; index: number; before: StageState; changes: readonly StageChanges[]; after: StageState }>;

type Walk = Readonly<{ stage: StageState | undefined; staged: readonly StagedLine[] }>;

const STAGE_FIELDS: ReadonlySet<string> = new Set(STAGE_CHANGE_FIELDS);

// Only the stage fields of a beat: its scene, expression, pose and sound fields are not stage changes.
const stageFieldsOf = (beat: Beat): StageChanges =>
  Object.fromEntries(Object.entries(beat).filter(([field]) => STAGE_FIELDS.has(field))) as StageChanges;

const hasChanges = (changes: StageChanges): boolean => Object.keys(changes).length > 0;

/** The line's own stage changes, then each beat's, leaving out the empty ones. */
export function changesOf(line: Line): StageChanges[] {
  return [line.stageChanges(), ...line.beats().map(stageFieldsOf)].filter(hasChanges);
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

const cache = new WeakMap<Project, StagedLine[]>();

/** The scenario lines of the project, each with its stage (worked out once per project). */
export function stageWalk(project: Project): StagedLine[] {
  const known = cache.get(project);
  if (known !== undefined) return known;
  const script = project.script();
  const lines = script.lines().each();
  const walk = lines.reduce<Walk>(stepper(project), { stage: undefined, staged: [] });
  cache.set(project, [...walk.staged]);
  return [...walk.staged];
}

/** The stage problems the line adds: all of an opening line's (its scene's too), the new ones of an inheriting line. */
export function addedProblems(staged: StagedLine): readonly string[] {
  const opening = staged.line.scene() !== undefined;
  const before = staged.before.problems();
  return staged.after.problems().slice(opening ? 0 : before.length);
}
