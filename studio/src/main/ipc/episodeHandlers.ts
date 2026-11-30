import type { EpisodeService } from '../services/EpisodeService.ts';
import type { Handlers } from './registry.ts';

type EpisodeChannel = Extract<keyof Handlers, `episode.${string}`>;

/** The episode panel's channels, each to its service call (its renders go through `video.render`). */
export function episodeHandlers(episode: EpisodeService): Pick<Handlers, EpisodeChannel> {
  return {
    'episode.read': ({ folder }) => episode.read(folder),
    'episode.publish': ({ folder, part }) => episode.publish(folder, part),
    'episode.save': ({ folder, episode: json }) => episode.save(folder, json),
  };
}
