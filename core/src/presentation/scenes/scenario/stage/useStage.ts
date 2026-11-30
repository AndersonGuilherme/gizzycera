import { useMemo } from 'react';
import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../../domain/script/Scene.ts';
import { StageFrames } from '../../../../domain/stage/StageFrames.ts';
import type { StageTrack } from '../../../../domain/stage/StageTrack.ts';
import type { StageView } from '../../../../domain/stage/StageView.ts';
import { SCENE_LIBRARY } from '../../../props/SceneLibraryFromCatalog.ts';
import type { SceneProps } from '../../SceneRegistry.ts';
import { anchorsFor } from './stageAnchors.ts';
import { animalBodyOf, bodiesFor } from './stageBodies.ts';

/** A scene with no track stays as it is set, its characters in the poses they have now. */
function stillPoses(spots: readonly Spot[], stateOf: (id: string) => CharacterState): string {
  return JSON.stringify(spots.map(({ character }) => ({ frame: 0, character, pose: stateOf(character).pose() })));
}

/** The run's track, the same object for the whole run (its base scene, events, poses and line ends); a still one without a track. */
function useTrack({ stage, scene, stateOf }: SceneProps<ScenarioScene>, spots: readonly Spot[]): Omit<StageTrack, 'frame'> {
  const posesNow = stage === undefined ? stillPoses(spots, stateOf) : '';
  const [base, events, poses, ends] = [stage?.base, stage?.events, stage?.poses, stage?.ends];
  return useMemo(
    () => (base === undefined ? { base: scene, events: [], poses: JSON.parse(posesNow) } : { base, events: events!, poses, ...(ends !== undefined && { ends }) }),
    [base, events, poses, ends, scene, posesNow],
  );
}

/**
 * The stage of the scene run in this frame, from the run's track: its base scene, its events and its poses (never the
 * segment's scene, which already carries the earlier lines' changes). The run is planned once; the track and the cast come
 * as the same objects every frame of a run (`SceneRuns` builds the track once).
 */
export function useStage(props: SceneProps<ScenarioScene>, spots: readonly Spot[]): StageView {
  const { aspect, cast } = props;
  const motion = props.motion ?? 'standard';
  const track = useTrack(props, spots);
  const spotsKey = JSON.stringify(spots);
  const frames = useMemo(
    () => StageFrames.of(track, { aspect, motion, facts: SCENE_LIBRARY, anchorOf: anchorsFor(spots, cast), bodyOf: bodiesFor(spots, cast), animalBodyOf }),
    // The aspect and the spots arrive as new objects each frame: their text stands for them.
    [track, aspect.text(), motion, cast, spotsKey],
  );
  return frames.at(props.stage?.frame ?? 0);
}
