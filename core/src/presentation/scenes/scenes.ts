import { scenarioBoxes } from '../../domain/layout/scenarioLayout.ts';
import { registerLessonScenes } from './lesson/lessonScenes.ts';
import { ScenarioView } from './scenario/ScenarioView.tsx';
import { SeriesTitleView } from './series/SeriesTitleView.tsx';
import { SeriesTitleLayout } from '../../domain/series/SeriesTitleLayout.ts';
import { SceneRegistry } from './SceneRegistry.ts';

/** Every scene the video knows how to draw (Remotion bundle only: it loads `.tsx`). */
export const sceneRegistry = registerLessonScenes(SceneRegistry.empty().register('scenario', { Component: ScenarioView, boxes: scenarioBoxes }))
  .register('series-title', { Component: SeriesTitleView, boxes: (scene, aspect) => SeriesTitleLayout.for(scene, aspect).boxes() });
