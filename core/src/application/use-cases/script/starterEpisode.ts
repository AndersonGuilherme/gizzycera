import type { EpisodeJson } from '../../../domain/episode/episodeTypes.ts';
import { Idea } from '../../../domain/idea/Idea.ts';
import type { ProjectFiles } from '../../ports/ProjectFolder.ts';

/** The idea a starter is drafted from: without its episode (a script written by hand has no blocks to cut it by yet). */
export function withoutEpisode(idea: Idea): Idea {
  const { episode, ...rest } = idea.toJson();
  return episode === undefined ? idea : Idea.fromJson(rest);
}

const lineIds = (script: unknown): readonly string[] =>
  ((script as { lines?: readonly { id: string }[] }).lines ?? []).map(({ id }) => id);

function episodeOver(script: unknown, mode: NonNullable<ReturnType<Idea['episode']>>['mode']): EpisodeJson {
  const ids = lineIds(script);
  const parts = ids.length === 0 ? [] : [{ id: 'part-1', from: ids[0]!, to: ids.at(-1)!, status: 'draft' as const }];
  return { version: 1, mode, parts };
}

/**
 * The starter's files for the idea as it was asked: idea.json keeps its episode and, for an episode, episode.json is
 * one draft part over the starter's lines in the mode asked (the blocks are written later, by hand or with the AI).
 */
export function starterFiles(files: ProjectFiles, idea: Idea): ProjectFiles {
  const episode = idea.episode();
  if (episode === undefined) return files;
  return { ...files, idea: idea.toJson(), episode: episodeOver(files.script, episode.mode) };
}
