import { DomainError } from '../../../domain/DomainError.ts';
import type { Episode } from '../../../domain/episode/Episode.ts';
import type { EpisodeFile } from '../../ports/EpisodeFile.ts';
import type { ProjectRepository } from '../../ports/ProjectRepository.ts';
import type { VoiceStore } from '../../ports/VoiceStore.ts';
import { factsOf, viewOf, type PartView } from './EpisodeStatus.ts';

export type PublishDependencies = Readonly<{
  repository: ProjectRepository;
  store: (folder: string) => VoiceStore;
  file: EpisodeFile;
  now?: () => Date;
}>;

/** The project's episode, or the refusal of a project that is not one. */
export function episodeOf(episode: Episode | undefined): Episode {
  if (episode) return episode;
  throw new DomainError('este projeto não é um episódio (falta o episode.json)');
}

/** Marks a part as published, remembering what its lines and voices were, so a later change shows. */
export class PublishPart {
  readonly #dependencies: PublishDependencies;

  constructor(dependencies: PublishDependencies) {
    this.#dependencies = dependencies;
  }

  async run(folder: string, number: number): Promise<PartView> {
    const { repository, store, file, now = () => new Date() } = this.#dependencies;
    const project = await repository.load(folder);
    const episode = episodeOf(project.episode());
    const part = episode.part(number);
    const facts = await factsOf(project, store(folder), episode.lineIdsOf(part));
    if (facts.missing.length > 0) throw new DomainError(`a parte ${number} tem falas sem voz: ${facts.missing.join(', ')} (gere as vozes antes de publicar)`);
    const published = episode.withPublished(part.id, { at: now().toISOString(), ...facts.fingerprints });
    await file.write(folder, published.toJson());
    return viewOf(published.part(number), number, facts);
  }
}
