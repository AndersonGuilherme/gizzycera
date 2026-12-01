import { isCrowd } from '../../../domain/crowd/CrowdPresets.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { Scene } from '../../../domain/script/Scene.ts';
import { Beats } from '../../../domain/timeline/Beats.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';

const NOT_SCENARIO = 'um beat muda a multidão ("crowd"), mas a cena na tela não é um cenário: ela não aparece';
const NO_PRESET = 'um beat muda a multidão ("crowd") sem "preset", mas a cena não tem multidão: dê o "preset" na cena ou no beat';

type Walk = Readonly<{ scene?: Scene; problems: readonly Problem[] }>;

// The scene with the first `count` beats of the line applied (a crowd beat without its preset merges into the crowd).
const withBeats = (scene: Scene, line: Line, count: number): Scene =>
  Beats.fromJson(line.beats().slice(0, count).map((changes) => ({ frame: 0, changes: { ...changes } }))).appliedTo(scene);

// The problem of one crowd beat over the scene on screen just before it.
function crowdProblem(scene: Scene | undefined, crowd: unknown): string | undefined {
  if (scene?.type !== 'scenario') return NOT_SCENARIO;
  if (isCrowd(crowd) || isCrowd(scene.crowd)) return undefined;
  return NO_PRESET;
}

function lineProblems(scene: Scene | undefined, line: Line): Problem[] {
  return line.beats().flatMap((beat, index) => {
    if (beat.crowd === undefined) return [];
    const message = crowdProblem(scene && withBeats(scene, line, index), beat.crowd);
    return message === undefined ? [] : [{ line: line.id(), message }];
  });
}

/**
 * A beat's crowd needs a scenario on screen, and a mood-only change (no preset) needs a crowd there already: either
 * way it would draw nobody. The scene of each line is its own or the one it inherits, with the beats before it.
 */
export const crowdBeatRule: ProjectRule = (project) => {
  const lines = project.script().lines().each();
  const walked = lines.reduce<Walk>((walk, line) => {
    const scene = line.scene() ?? walk.scene;
    const after = scene && withBeats(scene, line, line.beats().length);
    return { scene: after, problems: [...walk.problems, ...lineProblems(scene, line)] };
  }, { problems: [] });
  return [...walked.problems];
};
