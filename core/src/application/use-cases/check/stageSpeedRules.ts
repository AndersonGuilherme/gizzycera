import type { Project } from '../../../domain/project/Project.ts';
import { fastSteps } from '../../../domain/stage/stageSpeeds.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import { plannedRun, type StageFacts } from './checkAnchors.ts';
import { HARM } from './motionRules.ts';
import { estimatedRuns, lineAt, type EstimatedRun } from './stageTracks.ts';

// Frames judged past the last move's end: the step where it lands in its place.
const LANDING = 2;

/** The run's last frame to judge: its end, or the end of a move running past it. */
function untilOf(project: Project, run: EstimatedRun, facts: StageFacts): number {
  const moves = plannedRun(project, run, facts).moves();
  return Math.max(run.ends.at(-1) ?? 0, ...moves.map(({ start, frames }) => start + frames)) + LANDING;
}

/**
 * Spec §7 per frame (A5): sampled frame by frame as the renderer plans the run, no prop, animal or character steps
 * faster than the cap of the move drawing it (the travel cap when nothing moves it); errors, on the line of the jump.
 */
export function stageSpeedRule(facts: StageFacts): ProjectRule {
  return (project) => estimatedRuns(project).flatMap((run) => {
    const context = { aspect: project.aspect(), motion: project.motion(), until: untilOf(project, run, facts) };
    return fastSteps(plannedRun(project, run, facts), context).map(({ who, frame, share }): Problem => ({
      line: lineAt(run, frame + 1).id(),
      message: `"${who}" pula de um quadro para o outro ${share.toFixed(1)}× mais rápido que o limite seguro (até 0.6 da largura do quadro por segundo): pode causar ${HARM}; dê a "${who}" um movimento que comece de onde está (uma entrada só como primeiro movimento da cena)`,
    }));
  });
}
