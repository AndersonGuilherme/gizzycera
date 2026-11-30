import { useMemo } from 'react';
import { Placement } from '../../../../domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../../domain/script/Scene.ts';
import type { SceneProps } from '../../SceneRegistry.ts';
import { scenerySway, type StageClock } from '../../../../domain/stage/propMoment.ts';
import { reachedProps } from './reachedProps.ts';
import { drawnFigures, holdersOf } from './stageFigures.ts';
import { useStage } from './useStage.ts';

const clockOf = (props: SceneProps<ScenarioScene>): StageClock => ({ frame: props.stage?.frame ?? 0, mode: props.motion ?? 'standard' });

/**
 * The stage in this frame: the characters as drawn (from the run's base spots, with the stage's shifts and pointing),
 * what the props and animals are drawn with, how far the wind leans the trees and the stage's view (lights). `spots`:
 * the run's base spots, which the camera aims at (the figures stand on them, even after someone walks off).
 */
export function useStageWorld(props: SceneProps<ScenarioScene>) {
  const { characters, together } = props.stage?.base ?? props.scene;
  const spots = useMemo(() => Placement.for(characters, props.aspect, together), [characters, together, props.aspect.text()]);
  const staged = useStage(props, spots);
  const figures = drawnFigures(spots, staged, props);
  const view = reachedProps(staged, figures);
  const clock = clockOf(props);
  const stage = { view, clock, figureHeight: Placement.soloHeightOf(props.aspect), holders: holdersOf(figures, view) };
  const ground = Placement.groundOf(props.aspect);
  return { spots, view, sway: scenerySway(view, clock), characters: { figures, stage, ground }, props: stage };
}
