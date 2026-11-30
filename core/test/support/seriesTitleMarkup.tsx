import { renderToStaticMarkup } from 'react-dom/server';
import { SeriesTitleCard } from '../../src/presentation/scenes/series/SeriesTitleView.tsx';
import type { SeriesTitleScene } from '../../src/domain/series/SeriesTitleScene.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import type { CastMember } from '../../src/presentation/scenes/SceneRegistry.ts';

/** The title card drawn at `frame` (the view's body: Remotion's frame hook has no composition in node), as static markup. */
export const seriesTitleMarkup = (scene: SeriesTitleScene, view: Readonly<{ aspect: string; frame: number }>, cast: readonly CastMember[] = []): string =>
  renderToStaticMarkup(<SeriesTitleCard scene={scene} aspect={AspectRatio.of(view.aspect)} frame={view.frame} cast={cast} />);
