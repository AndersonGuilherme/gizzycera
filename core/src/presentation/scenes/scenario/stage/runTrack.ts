import type { ScenarioScene } from '../../../../domain/script/Scene.ts';
import type { StageTrack } from '../../../../domain/stage/StageTrack.ts';

/** A scenario run's track as the stage plans it: its base scene, its events, its poses and where its lines end. */
export type RunTrack = Omit<StageTrack, 'frame'>;

/**
 * The track the stage plans a run from: the run's own (its line ends too: a contact lasts to its line's end, not the
 * run's), or, with none, the scene as it is set, everyone in the poses (`poses`, JSON) they have now.
 */
export function runTrack(stage: RunTrack | undefined, still: Readonly<{ scene: ScenarioScene; poses: string }>): RunTrack {
  if (stage === undefined) return { base: still.scene, events: [], poses: JSON.parse(still.poses) };
  const { base, events, poses, ends } = stage;
  return { base, events, poses, ...(ends !== undefined && { ends }) };
}
