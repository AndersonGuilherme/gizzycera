import type { Project } from '../../../domain/project/Project.ts';
import { ELEMENT_MOTION_LIMITS } from '../../../domain/safety/ElementMotion.ts';
import type { CameraMoveJson } from '../../../domain/script/SceneElements.ts';
import { MoveTiming } from '../../../domain/stage/MoveTiming.ts';
import type { PlannedMove } from '../../../domain/stage/StageView.ts';
import { Fps } from '../../../domain/values/Time.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import { plannedRun, type StageFacts } from './checkAnchors.ts';
import { HARM } from './motionRules.ts';
import { beatFramesOf, estimatedRuns, isFollowed, lineAt, type EstimatedRun } from './stageTracks.ts';

const FPS = Fps.DEFAULT.value();
const { nearShare } = ELEMENT_MOTION_LIMITS;

/** Seconds in a message: one decimal, a dot, rounded half up. */
export const secondsText = (seconds: number): string => (Math.round(seconds * 10) / 10).toFixed(1);
// Rounded up to a tenth, so the value suggested is never under the limit (a hair of slack for float noise: 0.7 × 10).
const ceilingText = (seconds: number): string => (Math.ceil(seconds * 10 - 1e-9) / 10).toFixed(1);

/** A planned move of a run, its line and the safe minimum in standard mode (the speed limit itself). */
type Judged = Readonly<{ move: PlannedMove; line: string; standard: number; run: EstimatedRun }>;
type Judge = (judged: Judged, project: Project) => string | undefined;

function judgedMoves(project: Project, facts: StageFacts): Judged[] {
  return estimatedRuns(project).flatMap((run) => plannedRun(project, run, facts).moves().map((move) => {
    const standard = MoveTiming.minimumSeconds({ distance: move.distance, easing: move.easing, kind: move.kind, mode: 'standard' });
    return { move, line: lineAt(run, move.start).id(), standard, run };
  }));
}

function moveRule(facts: StageFacts, judges: readonly Judge[]): ProjectRule {
  return (project) => judgedMoves(project, facts).flatMap((judged) =>
    judges.flatMap((judge) => judge(judged, project) ?? []).map((message): Problem => ({ line: judged.line, message })));
}

const tooFast: Judge = ({ move, standard }) => {
  if (move.asked === undefined || move.asked >= standard) return undefined;
  // The minimum rounds up, so the value shown is itself safe and a duration that follows it passes.
  const [asked, minimum] = [secondsText(move.asked), ceilingText(standard)];
  return `o movimento de "${move.who}" pede ${asked} s, mas o mais rápido seguro é ${minimum} s (até 0.6 da largura do quadro por segundo; arremessos até 1.0 por 0.4 s): mais rápido pode causar ${HARM}; tire "duration" ou use ${minimum} ou mais`;
};

const nearLimit: Judge = ({ move, standard }) => {
  const asked = move.asked;
  if (asked === undefined || asked < standard || asked >= standard / nearShare) return undefined;
  return `o movimento de "${move.who}" está perto do limite de velocidade: prefira ${ceilingText(standard / nearShare)} s ou mais`;
};

// `minimum` is for the project's mode: in gentle mode it is the slower one the engine uses.
const slowedDown: Judge = ({ move }, project) => {
  if (project.motion() !== 'gentle' || move.asked === undefined || move.asked >= move.minimum) return undefined;
  return `o projeto usa movimento suave (motion: gentle): o movimento de "${move.who}" fica mais lento (${secondsText(move.minimum)} s) do que o pedido`;
};

const cutShort: Judge = ({ move, run }, project) => {
  if (!isFollowed(project, run) || move.start + move.frames <= run.ends.at(-1)!) return undefined;
  return `o movimento de "${move.who}" leva ${secondsText(move.frames / FPS)} s e a cena muda antes de ele terminar`;
};

/** The safe minimum of a move a line asks (seconds, rounded up to a tenth as the check shows it: following it passes). */
export type MoveMinimum = Readonly<{ line: string; who: string; seconds: number }>;

// The line's own moves start where it starts (a beat's start later).
const startsItsLine = ({ move, run }: Judged): boolean => run.ends.includes(move.start) || move.start === 0;

/** The standard safe minimum of each move a line asks at its start, for the editor to show before a duration is typed. */
export function safeMoveMinimums(project: Project, facts: StageFacts): readonly MoveMinimum[] {
  return judgedMoves(project, facts).filter(startsItsLine).map(({ move, line, standard }) => ({ line, who: move.who, seconds: Number(ceilingText(standard)) }));
}

/** A move asked faster than the standard safe minimum (the engine would stretch it): errors. */
export function moveSpeedRule(dependencies: StageFacts): ProjectRule {
  return moveRule(dependencies, [tooFast]);
}

/** A move near the speed limit, slowed down by gentle motion, or cut by the next scene: warnings. */
export function moveComfortRule(dependencies: StageFacts): ProjectRule {
  return moveRule(dependencies, [nearLimit, slowedDown, cutShort]);
}

/** The frame of the first move of `who` in the run, if it walks in (`enter-*`) after the run starts. */
function entranceOf(run: EstimatedRun, who: string): number | undefined {
  const moves = run.events.flatMap(({ frame, changes }) => (changes.moves ?? []).filter((move) => move.who === who).map((move) => ({ frame, move })));
  const first = moves[0];
  return first !== undefined && first.frame > 0 && first.move.path.startsWith('enter-') ? first.frame : undefined;
}

type Aim = Readonly<{ frame: number; line: string; target: string }>;

/** The cameras of the run that aim at a character: its scene's at the start, then each beat's at its estimated frame. */
function aimsOf(project: Project, run: EstimatedRun): Aim[] {
  const opening = run.base.camera?.target;
  const first = opening === undefined ? [] : [{ frame: 0, line: run.lines[0]!.id(), target: opening }];
  return [...first, ...run.lines.flatMap((line, index) => {
    const frames = beatFramesOf(project, run, index);
    return line.beats().flatMap((beat, order) => {
      const target = (beat.camera as CameraMoveJson | undefined)?.target;
      return target === undefined ? [] : [{ frame: frames[order]!, line: line.id(), target }];
    });
  })];
}

/**
 * A camera aimed at a character before it walks in from off screen: it frames the empty place where the character will
 * stand (the camera aims at the scene's spots); warnings.
 */
export const waitingTargetRule: ProjectRule = (project) => estimatedRuns(project).flatMap((run) =>
  aimsOf(project, run).flatMap(({ frame, line, target }): Problem[] => {
    const entrance = entranceOf(run, target);
    if (entrance === undefined || frame >= entrance) return [];
    const message = `a câmera mira "${target}", que entra andando depois: até lá ela enquadra o lugar vazio; mire em quem já está em cena ou faça "${target}" entrar na primeira fala`;
    return [{ line, message }];
  }));
