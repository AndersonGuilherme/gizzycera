import { SHAKE_LIMITS } from '../../../domain/camera/Shake.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { cameraCuesOf, isMove, isShake, lineSeconds, type CameraCue } from '../../../domain/script/CameraCues.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { LineRule, Problem, ProjectRule } from './CheckRule.ts';
import { cameraPaceProblems, isFastMove } from './cameraPace.ts';

// Shaking the whole frame and rushing it around are what makes viewers with photosensitive epilepsy, vestibular
// disorders or motion sickness unwell; the engine already keeps the camera safe, the check says when a script asks for more.
export const HARM = 'enjoo e crises em quem tem fotossensibilidade ou labirintite';
// About a second: a shake and a move closer than this add up.
const TOGETHER_SECONDS = 1;

function linesOf(project: Project): readonly Line[] {
  const script = project.script();
  return script.lines().each();
}

function cuesOf(project: Project): CameraCue[] {
  return cameraCuesOf(linesOf(project));
}

/** A shake stronger than the safe limit (the engine would hold it at the limit anyway). */
export const shakeStrengthRule: LineRule = ({ line }) =>
  cameraCuesOf([line])
    .filter(({ camera }) => isShake(camera) && (camera.intensity ?? 1) > SHAKE_LIMITS.maximumIntensity)
    .map(({ camera }) => `tremor de câmera com intensity ${camera.intensity} passa do limite seguro (${SHAKE_LIMITS.maximumIntensity}): sacudir a imagem inteira com força pode causar ${HARM}; use até ${SHAKE_LIMITS.maximumIntensity}`);

const backToBack = (previous: CameraCue, cue: CameraCue): boolean => cue.index - previous.index <= 1;

/** A shake on the same line as another, or on the line right after one. */
export const shakeRepeatRule: ProjectRule = (project) => {
  const shakes = cuesOf(project).filter(({ camera }) => isShake(camera));
  return shakes.slice(1).flatMap((cue, order) => {
    const previous = shakes[order]!;
    if (!backToBack(previous, cue)) return [];
    const message = `tremor logo depois de outro (fala ${previous.line.id()}): tremores seguidos sacodem a imagem por tempo demais e podem causar ${HARM}; deixe ao menos uma fala entre eles`;
    return [{ line: cue.line.id(), message } satisfies Problem];
  });
};

// In the same line; or on the next one after a short line, when the move goes fast.
function closeTogether(project: Project, first: CameraCue, second: CameraCue): boolean {
  if (first.index === second.index) return true;
  const move = isMove(first.camera) ? first : second;
  const short = second.index - first.index === 1 && lineSeconds(first.line, project.language()) < TOGETHER_SECONDS;
  return short && isFastMove(project, linesOf(project), move);
}

const shakeAndMove = (first: CameraCue, second: CameraCue): boolean =>
  (isShake(first.camera) && isMove(second.camera)) || (isMove(first.camera) && isShake(second.camera));

/** A shake and a fast zoom, pan or follow in about the same second. */
export const shakeAndMoveRule: ProjectRule = (project) => {
  const cues = cuesOf(project);
  return cues.slice(1).flatMap((second, order) => {
    const first = cues[order]!;
    if (!shakeAndMove(first, second) || !closeTogether(project, first, second)) return [];
    const message = `tremor e movimento de câmera quase juntos (fala ${first.line.id()}): somados, podem causar ${HARM}; separe-os por ao menos um segundo`;
    return [{ line: second.line.id(), message } satisfies Problem];
  });
};

/** In gentle motion the camera never shakes: say so where the script asks for a shake. */
export const gentleShakeRule: LineRule = ({ project, line }) => {
  if (project.motion() !== 'gentle' || !cameraCuesOf([line]).some(({ camera }) => isShake(camera))) return [];
  return ['o projeto usa movimento suave (motion: gentle): o tremor desta fala não treme, a câmera fica parada'];
};

/** A move asked in too short a scene goes at the safe speed instead, and may not reach its end. */
export const cameraPaceRule: ProjectRule = (project) => cameraPaceProblems(project, linesOf(project));
