import type { Project } from '../../../domain/project/Project.ts';
import type { CameraMoveJson } from '../../../domain/script/SceneElements.ts';
import type { StageChanges } from '../../../domain/script/StageElements.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import { beatFramesOf, estimatedRuns, lineAt, type EstimatedRun } from './stageTracks.ts';

/** The frame of the first move of `who` in the run, if it walks in (`enter-*`) after the run starts. */
export function entranceOf(run: EstimatedRun, who: string): number | undefined {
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

/** What a change makes a character do with a prop: the character, the verb and the prop. */
type Handling = Readonly<{ who: string; verb: string; prop: string }>;

const thrownTo = (changes: StageChanges): string | undefined => (typeof changes.throw?.to === 'string' ? changes.throw.to : undefined);
// What each kind of change makes the characters it names do.
const HANDLINGS: readonly ((changes: StageChanges) => Handling[])[] = [
  ({ hold }) => (hold ? [{ who: hold.character, verb: 'segura', prop: hold.prop }] : []),
  ({ give }) => (give ? [{ who: give.from, verb: 'entrega', prop: give.prop }, { who: give.to, verb: 'recebe', prop: give.prop }] : []),
  ({ throw: thrown }) => (thrown ? [{ who: thrown.character, verb: 'joga', prop: thrown.prop }] : []),
  (changes) => {
    const target = thrownTo(changes);
    return target === undefined ? [] : [{ who: target, verb: 'recebe', prop: changes.throw!.prop }];
  },
];
const handlingsOf = (changes: StageChanges): Handling[] => HANDLINGS.flatMap((handling) => handling(changes));

/**
 * A character who holds, gives, throws or receives a prop while it still waits off screen for its entrance (A1): the
 * prop flies off the frame to (or from) it; warnings, on the line that asks it.
 */
export const handlingBeforeEntranceRule: ProjectRule = (project) => estimatedRuns(project).flatMap((run) =>
  run.events.flatMap(({ frame, changes }) => handlingsOf(changes).flatMap(({ who, verb, prop }): Problem[] => {
    const entrance = entranceOf(run, who);
    if (entrance === undefined || frame >= entrance) return [];
    const message = `"${who}" ${verb} "${prop}" antes de entrar (ainda fora do quadro): faça "${who}" entrar antes, ou deixe isso para depois da entrada`;
    return [{ line: lineAt(run, frame).id(), message }];
  })));
