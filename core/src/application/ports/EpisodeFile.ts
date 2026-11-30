import type { EpisodeJson } from '../../domain/episode/Episode.ts';

/** The `episode.json` of a project folder. */
export interface EpisodeFile {
  /** `undefined` when the folder has no `episode.json`. */
  read(folder: string): Promise<EpisodeJson | undefined>;
  write(folder: string, episode: EpisodeJson): Promise<void>;
}
