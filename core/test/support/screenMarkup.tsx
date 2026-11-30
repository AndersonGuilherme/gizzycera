import { renderToStaticMarkup } from 'react-dom/server';
import type { StoryScreen } from '../../src/domain/script/StoryScreens.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { ScreenView } from '../../src/presentation/scenes/scenario/ScreenView.tsx';
import { scenarioMarkup } from './scenarioMarkup.tsx';

/** The screen alone at a frame, and the whole scenario scene that holds it (to see what the camera plane has inside). */
export function screenMarkup(screen: StoryScreen, aspect: string, frame = 20): Readonly<{ screenHtml: string; sceneHtml: string }> {
  const screenHtml = renderToStaticMarkup(<ScreenView screen={screen} aspect={AspectRatio.of(aspect)} frame={frame} />);
  const scene = { type: 'scenario', background: { vector: 'field' }, characters: [], screen } as const;
  const sceneHtml = scenarioMarkup({ scene, cast: [], aspect, frame, camera: { frame: 0, frames: 1 } });
  return { screenHtml, sceneHtml };
}
