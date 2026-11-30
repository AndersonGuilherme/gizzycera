import { registerLessonLayouts } from './lessonLayouts.ts';
import { LayoutRegistry } from './LayoutRegistry.ts';
import { SeriesTitleLayout } from '../series/SeriesTitleLayout.ts';
import { registerScenarioLayout } from './scenarioLayout.ts';

/** Registry with the layouts of every known scene; each call creates a new registry. */
export function createLayoutRegistry(): LayoutRegistry {
  const registry = registerScenarioLayout(registerLessonLayouts(LayoutRegistry.empty()));
  return registry.register('series-title', (scene, aspect) => SeriesTitleLayout.for(scene, aspect).boxes());
}
