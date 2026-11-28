import type { ScenarioScene } from '../script/Scene.ts';
import type { StageEventJson } from './StageEvents.ts';

/** The stage of a scene run: its first scene, the events of its lines and the frame on screen, all counted from the run start (video frames). */
export type StageTrack = Readonly<{ base: ScenarioScene; events: readonly StageEventJson[]; frame: number }>;

/** A stage that nothing changes: previews and sheets. */
export function stillTrack(scene: ScenarioScene, frame: number): StageTrack {
  return { base: scene, events: [], frame };
}
