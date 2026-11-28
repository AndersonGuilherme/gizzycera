import type { ScenarioScene } from '../script/Scene.ts';
import type { PoseChange } from './Postures.ts';
import type { StageEventJson } from './StageEvents.ts';

/**
 * The stage of a scene run: its first scene, the events of its lines, the poses its lines and beats give the characters
 * (absent: everyone neutral) and the frame on screen, all counted from the run start (video frames).
 */
export type StageTrack = Readonly<{ base: ScenarioScene; events: readonly StageEventJson[]; poses?: readonly PoseChange[]; frame: number }>;

/** A stage that nothing changes: previews and sheets. */
export function stillTrack(scene: ScenarioScene, frame: number): StageTrack {
  return { base: scene, events: [], frame };
}
