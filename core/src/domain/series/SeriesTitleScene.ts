import type { SeriesLook } from './Series.ts';

/** The title card of an episode: the series name over the episode's question. `name` and `look` come from the series (or the project) when absent. */
export type SeriesTitleScene = Readonly<{ type: 'series-title'; question: string; name?: string; look?: SeriesLook }>;
