import type { EpisodeFile } from '../../../src/application/ports/EpisodeFile.ts';
import type { ProjectRepository } from '../../../src/application/ports/ProjectRepository.ts';
import type { RecordedVoice } from '../../../src/application/ports/VoiceStore.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Episode, type EpisodeJson } from '../../../src/domain/episode/Episode.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';

const IDS = ['1', '2', '3', '4', '5', '6'];

/** Six lines: 1 hook, 2-3 part 1, 4-5 part 2, 6 closing. */
export const baseEpisode: EpisodeJson = {
  version: 1,
  blocks: { hook: { from: '1', to: '1' }, closing: { from: '6', to: '6' } },
  parts: [
    { id: 'part-1', from: '2', to: '3', status: 'draft' },
    { id: 'part-2', from: '4', to: '5', status: 'draft' },
  ],
};

/** `texts` replaces the text of a line by id; `episode` is the episode.json content (none: no episode). */
export function episodeProject(texts: Readonly<Record<string, string>> = {}, episode: EpisodeJson | null = baseEpisode): Project {
  const lines = IDS.map((id) => Line.of(CharacterId.of('nina'), { id, chapter: Chapter.of(1), text: texts[id] ?? `Fala ${id}.` }));
  return Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.of('16:9'), voice: { provider: 'qwen' } },
    { cast: Cast.of([]), script: Script.of(['A'], Lines.of(lines)), warnings: [], ...(episode ? { episode: Episode.of(episode, IDS) } : {}) },
  );
}

export function voiced(store: InMemoryVoiceStore, ids: readonly string[], version = 'a'): void {
  const seconds = 2;
  ids.forEach((id) => store.records.set(id, { file: `voice/${id}.wav`, hash: `${version}${id}`, durationSeconds: seconds, envelope: [], visemes: '' } satisfies RecordedVoice));
}

export class InMemoryEpisodeFile implements EpisodeFile {
  json: EpisodeJson | undefined;

  async read(): Promise<EpisodeJson | undefined> {
    return this.json;
  }

  async write(_folder: string, episode: EpisodeJson): Promise<void> {
    this.json = episode;
  }
}

/** A repository that returns whatever project `current` points at (reloading the script = reassigning). */
export const repositoryOf = (current: () => Project): ProjectRepository => ({ load: async () => current() });
