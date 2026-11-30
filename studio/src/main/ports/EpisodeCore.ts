import type { RenderCut } from '../../shared/contract.ts';
import type { EpisodeBlock, EpisodePart } from '../../shared/episode.ts';
import type { OutputFiles } from './VideoCore.ts';

/** What core says of a project's episode: each part's status and the blocks it still lacks. */
export type EpisodeFacts = Readonly<{ parts: readonly EpisodePart[]; missingBlocks: readonly EpisodeBlock[] }>;

/** Core's episode use cases on a project folder (episode.json). */
export interface EpisodeCore {
  /** undefined when the project has no episode.json. */
  facts(folder: string): Promise<EpisodeFacts | undefined>;
  /** Marks part N published; refuses a part that does not exist or has a line without a voice (core's message). */
  publish(folder: string, part: number): Promise<void>;
  /** Writes episode.json after core's schema and its parts against the saved script; refuses with core's message. */
  save(folder: string, episode: unknown): Promise<void>;
  /** Where core's episode render writes a cut's video and captions, relative to the project folder. */
  outputFiles(cut: RenderCut): Promise<OutputFiles>;
}
