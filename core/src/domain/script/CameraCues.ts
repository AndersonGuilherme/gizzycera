import { speechPaceOf } from '../idea/speechPace.ts';
import type { Language } from '../values/Language.ts';
import type { Line } from './Line.ts';
import type { CameraMoveJson } from './SceneElements.ts';

/** A camera a line sets, by the scene it opens or by one of its beats; `index` is the line's place in the script. */
export type CameraCue = Readonly<{ line: Line; index: number; camera: CameraMoveJson }>;

const STILL_TYPES = new Set<CameraMoveJson['type']>(['still', 'shake']);

export const isShake = (camera: CameraMoveJson): boolean => camera.type === 'shake';
/** A zoom, pan or follow: the whole frame travels. */
export const isMove = (camera: CameraMoveJson): boolean => !STILL_TYPES.has(camera.type);

function sceneCamera(line: Line): CameraMoveJson[] {
  const scene = line.scene();
  return scene?.type === 'scenario' && scene.camera ? [scene.camera] : [];
}

// A beat may set any scene field; the schema validates its camera like a scene's.
function beatCameras(line: Line): CameraMoveJson[] {
  return line.beats().flatMap((beat) => (beat.camera ? [beat.camera as CameraMoveJson] : []));
}

/** Every camera the lines set, in the order they come on screen: a line's scene first, then its beats. */
export function cameraCuesOf(lines: readonly Line[]): CameraCue[] {
  return lines.flatMap((line, index) => [...sceneCamera(line), ...beatCameras(line)].map((camera) => ({ line, index, camera })));
}

/** About how long a line takes to say (by its word count; a silent line, its silence): the check has no voice yet. */
export function lineSeconds(line: Line, language: Language): number {
  const silence = line.silence();
  if (silence !== undefined) return silence;
  const words = line.text().split(/\s+/).filter(Boolean);
  return words.length / speechPaceOf(language);
}
