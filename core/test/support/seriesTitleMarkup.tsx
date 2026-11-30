import { renderToStaticMarkup } from 'react-dom/server';
import { SeriesTitleCard } from '../../src/presentation/scenes/series/SeriesTitleView.tsx';
import type { SeriesTitleScene } from '../../src/domain/series/SeriesTitleScene.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';

/** The title card drawn at `frame` (the view's body: Remotion's frame hook has no composition in node), as static markup. */
export const seriesTitleMarkup = (scene: SeriesTitleScene, aspect: string, frame: number): string =>
  renderToStaticMarkup(<SeriesTitleCard scene={scene} aspect={AspectRatio.of(aspect)} frame={frame} />);
