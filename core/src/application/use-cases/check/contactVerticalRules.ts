import type { Project } from '../../../domain/project/Project.ts';
import { Placement } from '../../../domain/scenario/Placement.ts';
import type { Pair, ScenarioScene } from '../../../domain/script/Scene.ts';
import { withTogether } from '../../../domain/script/scenePairs.ts';
import { omitted } from '../../../domain/stage/elementList.ts';
import type { Problem } from './CheckRule.ts';
import { estimatedRuns, type EstimatedRun } from './stageTracks.ts';
import { changesOf } from './stageWalk.ts';

const samePair = (one: Pair, other: Pair): boolean => one.includes(other[0]) && one.includes(other[1]);

/** The pairs a line's own contacts make on the run's scene (none declared before). */
function pairsOf(run: EstimatedRun, index: number): readonly Pair[] {
  return withTogether(omitted(run.base, 'together'), changesOf(run.lines[index]!)).together ?? [];
}

/** Whether the scene shows exactly the pair: only then does 9:16 stand them side by side. */
const onlyThem = (scene: ScenarioScene, pair: Pair): boolean => scene.characters.length === 2 && scene.characters.every(({ character }) => pair.includes(character));

/** In 9:16 a pair interacting on a later line than the scene's opening one stands where the scene put it, not side by side. */
function undeclared(run: EstimatedRun): Problem[] {
  const declared = run.base.together ?? [];
  return run.lines.slice(1).flatMap((line, index) => pairsOf(run, index + 1)
    .filter((pair) => onlyThem(run.base, pair) && !declared.some((each) => samePair(each, pair)))
    .map(([first, second]) => ({ line: line.id(), message: `${first} e ${second} não estão lado a lado em 9:16: declare a interação na fala que abre a cena` })));
}

/** 9:16 errors: an interacting pair that is not standing side by side. */
export const verticalErrors = (project: Project): Problem[] => (project.aspect().vertical() ? estimatedRuns(project).flatMap(undeclared) : []);

/** A character of a 9:16 pair placed by a point below the ground: it stands over the caption's area. */
function belowGround(project: Project, run: EstimatedRun): Problem[] {
  if ((run.base.together ?? []).length === 0) return [];
  const aspect = project.aspect();
  const ground = Placement.groundOf(aspect) / aspect.height();
  const low = run.base.characters.filter(({ position }) => typeof position === 'object' && position.y > ground + 1e-6);
  const line = run.lines[0]!.id();
  return low.map(({ character }) => ({ line, message: `${character} fica abaixo do chão em 9:16: por cima da área da legenda (use y até ${ground.toFixed(2)})` }));
}

/** 9:16 warnings: a paired character standing over the caption. */
export const verticalWarnings = (project: Project): Problem[] => (project.aspect().vertical() ? estimatedRuns(project).flatMap((run) => belowGround(project, run)) : []);
