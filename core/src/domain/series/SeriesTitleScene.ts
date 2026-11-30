import type { Background } from '../script/Scene.ts';
import type { SeriesLook } from './Series.ts';

/**
 * The title card of an episode: the series name over the episode's question. `name` and `look` come from the series (or
 * the project) when absent. With a `background` (a scenario backdrop) the series `cast` (up to 3) waves in front of it
 * and the texts sit on a panel above their heads; without it, the card is flat.
 */
export type SeriesTitleScene = Readonly<{
  type: 'series-title'; question: string; name?: string; look?: SeriesLook; background?: Background; cast?: readonly string[];
}>;
