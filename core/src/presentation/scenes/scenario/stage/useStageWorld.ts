import { Placement, type Spot } from '../../../../domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../../domain/script/Scene.ts';
import type { AspectRatio } from '../../../../domain/values/AspectRatio.ts';
import type { SceneProps } from '../../SceneRegistry.ts';
import { scenerySway, type StageClock } from './propMoment.ts';
import { bodyFollows, drawnFigures } from './stageFigures.ts';
import { useStage } from './useStage.ts';

// A prop's chalk line is as wide as the characters' (6 rig units of a 630-unit tall drawing).
const CHALK_WIDTH = 6;
const RIG_HEIGHT = 630;

const chalkOf = (spots: readonly Spot[], aspect: AspectRatio): number => (CHALK_WIDTH * (spots[0]?.height ?? Placement.soloHeightOf(aspect))) / RIG_HEIGHT;
const clockOf = (props: SceneProps<ScenarioScene>): StageClock => ({ frame: props.stage?.frame ?? 0, mode: props.motion ?? 'standard' });

/**
 * The stage in this frame: the characters as drawn (from the run's base spots, with the stage's shifts and pointing),
 * what the props and animals are drawn with, how far the wind leans the trees and the stage's view (lights).
 */
export function useStageWorld(props: SceneProps<ScenarioScene>) {
  const spots = Placement.for((props.stage?.base ?? props.scene).characters, props.aspect);
  const view = useStage(props, spots);
  const figures = drawnFigures(spots, view, props.stateOf);
  const clock = clockOf(props);
  const stage = { view, clock, chalk: chalkOf(spots, props.aspect), holders: bodyFollows(figures, props.cast) };
  return { view, sway: scenerySway(view, clock), characters: { figures, cast: props.cast, stage }, props: stage };
}
