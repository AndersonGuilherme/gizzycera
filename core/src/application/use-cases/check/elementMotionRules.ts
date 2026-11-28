import type { Project } from '../../../domain/project/Project.ts';
import { ELEMENT_MOTION_LIMITS, LIGHT_LIMITS } from '../../../domain/safety/ElementMotion.ts';
import type { CameraMoveJson } from '../../../domain/script/SceneElements.ts';
import type { StageLight } from '../../../domain/script/StageElements.ts';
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
  // The suggestion rounds up, so a duration that follows it passes.
  const [asked, minimum, suggested] = [secondsText(move.asked), secondsText(standard), ceilingText(standard)];
  return `o movimento de "${move.who}" pede ${asked} s, mas o mais rápido seguro é ${minimum} s (até 0.6 da largura do quadro por segundo; arremessos até 1.0 por 0.4 s): mais rápido pode causar ${HARM}; tire "duration" ou use ${suggested} ou mais`;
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

/** A move asked faster than the standard safe minimum (the engine would stretch it): errors. */
export function moveSpeedRule(dependencies: StageFacts): ProjectRule {
  return moveRule(dependencies, [tooFast]);
}

/** A move near the speed limit, slowed down by gentle motion, or cut by the next scene: warnings. */
export function moveComfortRule(dependencies: StageFacts): ProjectRule {
  return moveRule(dependencies, [nearLimit, slowedDown, cutShort]);
}

type LightChange = Readonly<{ frame: number; line: string }>;

/** The frames where a run's light really changes (setting it to the light it has is no change). */
function lightChanges(run: EstimatedRun): LightChange[] {
  const start: Readonly<{ light: StageLight; changes: LightChange[] }> = { light: run.base.lights ?? 'on', changes: [] };
  return run.events.reduce((walk, { frame, changes }) => {
    const light = changes.lights;
    if (light === undefined || light === walk.light) return walk;
    return { light, changes: [...walk.changes, { frame, line: lineAt(run, frame).id() }] };
  }, start).changes;
}

function blinks(run: EstimatedRun): Problem[] {
  const changes = lightChanges(run);
  return changes.slice(1).flatMap((change, order) => {
    const first = changes[order]!;
    const gap = (change.frame - first.frame) / FPS;
    if (gap >= LIGHT_LIMITS.minimumGapSeconds) return [];
    const message = `as luzes mudam de novo ${secondsText(gap)} s depois (fala ${first.line}): luz piscando pode causar ${HARM}; deixe ao menos 1 s entre mudanças`;
    return [{ line: change.line, message }];
  });
}

/** Two light changes in a run closer than `LIGHT_LIMITS.minimumGapSeconds`: errors (W5). */
export const lightsBlinkRule: ProjectRule = (project) => estimatedRuns(project).flatMap(blinks);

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
