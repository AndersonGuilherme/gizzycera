import type { FC } from 'react';
import type { ScenarioScene } from '../../../domain/script/Scene.ts';
import type { SeriesTitleScene } from '../../../domain/series/SeriesTitleScene.ts';
import { stillTrack } from '../../../domain/stage/StageTrack.ts';
import { ScenarioView } from '../scenario/ScenarioView.tsx';
import type { SceneProps } from '../SceneRegistry.ts';

const EMPTY_SET = (background: NonNullable<SeriesTitleScene['background']>): ScenarioScene => ({ type: 'scenario', background, characters: [] });

/** The scenario backdrop of the card, drawn by the scenario's own view with nobody on it (the cast is drawn by the card). */
export const SeriesBackdrop: FC<Readonly<{ props: SceneProps<SeriesTitleScene>; background: NonNullable<SeriesTitleScene['background']> }>> = ({ props, background }) => {
  const scene = EMPTY_SET(background);
  return <ScenarioView {...props} scene={scene} stage={{ ...stillTrack(scene, 0), frame: 0 }} shot={undefined} />;
};
