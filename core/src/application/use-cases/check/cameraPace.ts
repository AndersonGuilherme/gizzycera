import { DomainError } from '../../../domain/DomainError.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { Placement } from '../../../domain/scenario/Placement.ts';
import { SceneCamera } from '../../../domain/scenario/SceneCamera.ts';
import { isMove, lineSeconds, type CameraCue } from '../../../domain/script/CameraCues.ts';
import type { Line } from '../../../domain/script/Line.ts';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import { TAIL_SECONDS } from '../../../domain/video/VideoClock.ts';
import type { Problem } from './CheckRule.ts';

// A move that needs more than half its scene at the speed limit is a fast one.
const FAST_SHARE = 0.5;

// The lines a scene lasts (the one that opens it and the ones that inherit it); the last scene keeps the tail too.
function sceneSeconds(project: Project, lines: readonly Line[], start: number): number {
  const next = lines.findIndex((line, index) => index > start && line.scene() !== undefined);
  const span = lines.slice(start, next === -1 ? lines.length : next);
  const tail = next === -1 ? TAIL_SECONDS : 0;
  return span.reduce((seconds, line) => seconds + lineSeconds(line, project.language()), tail);
}

// Too many characters or a target out of the scene are errors of the layout rule: here they only skip the scene.
function skipped(error: unknown): number {
  if (error instanceof DomainError) return 0;
  throw error;
}

function minimumSeconds(project: Project, scene: ScenarioScene): number {
  try {
    const aspect = project.aspect();
    return SceneCamera.of(scene.camera, { spots: Placement.for(scene.characters, aspect, scene.together), aspect }, project.motion()).minimumSeconds();
  } catch (error) {
    return skipped(error);
  }
}

type Opening = Readonly<{ line: Line; scene: ScenarioScene; seconds: number; needed: number }>;

function openingAt(project: Project, lines: readonly Line[], index: number): Opening | undefined {
  const line = lines[index]!;
  const scene = line.scene();
  if (scene?.type !== 'scenario' || !scene.camera || !isMove(scene.camera)) return undefined;
  return { line, scene, seconds: sceneSeconds(project, lines, index), needed: minimumSeconds(project, scene) };
}

/** Whether a camera move goes fast: more than half its scene at the speed limit (a move set by a beat counts as fast). */
export function isFastMove(project: Project, lines: readonly Line[], cue: CameraCue): boolean {
  const opening = openingAt(project, lines, cue.index);
  if (!opening || opening.scene.camera !== cue.camera) return true;
  return opening.needed > opening.seconds * FAST_SHARE;
}

/** The scenes whose camera move would need more time than the scene is estimated to last. */
export function cameraPaceProblems(project: Project, lines: readonly Line[]): Problem[] {
  const openings = lines.flatMap((_line, index) => openingAt(project, lines, index) ?? []);
  return openings.flatMap(({ line, scene, seconds, needed }) => {
    if (needed <= seconds) return [];
    const message = `câmera (${scene.camera!.type}) rápida demais para a cena (uns ${seconds.toFixed(1)} s; o ritmo seguro pede uns ${needed.toFixed(1)} s): ela vai no ritmo seguro e pode não chegar ao fim`;
    return [{ line: line.id(), message } satisfies Problem];
  });
}
