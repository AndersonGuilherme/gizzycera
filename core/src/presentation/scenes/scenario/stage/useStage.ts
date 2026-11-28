import { useMemo } from 'react';
import type { ScenarioScene } from '../../../../domain/script/Scene.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import { stillTrack } from '../../../../domain/stage/StageTrack.ts';
import type { StageView } from '../../../../domain/stage/StageView.ts';
import { SCENE_LIBRARY } from '../../../props/SceneLibraryFromCatalog.ts';
import type { SceneProps } from '../../SceneRegistry.ts';
import { StagePlans } from './StagePlans.ts';

/**
 * The stage of the scene run in this frame, from the run's base scene and its events (never the segment's scene, which
 * already carries the earlier lines' changes). The plans are kept for the run: the key is what they are built from,
 * because the track arrives as a new object each frame. A scene with no track stays as it is set.
 */
export function useStage(props: SceneProps<ScenarioScene>, spots: readonly Spot[]): StageView {
  const track = props.stage ?? stillTrack(props.scene, 0);
  const motion = props.motion ?? 'standard';
  const key = JSON.stringify([track.base, track.events, props.aspect.text(), motion, props.cast]);
  // The key stands for the track, the aspect, the mode and the cast.
  const plans = useMemo(() => StagePlans.of({ track, aspect: props.aspect, motion, facts: SCENE_LIBRARY, cast: props.cast }), [key]);
  return plans.viewAt(track.frame, { spots, stateOf: props.stateOf });
}
