import type { RenderCut } from '../../../shared/contract.ts';
import { EPISODE_BLOCKS } from '../../../shared/episode.ts';
import type { EpisodeCore, EpisodeFacts } from '../../ports/EpisodeCore.ts';
import type { OutputFiles } from '../../ports/VideoCore.ts';
import { StudioError } from '../../services/StudioError.ts';
import { translate } from '../../text.ts';

type CoreEpisode = typeof import('gizzycera-core/src/presentation/cli/composition/episode.ts');
type CoreVideo = typeof import('gizzycera-core/src/presentation/cli/composition/video.ts');
type EpisodeFile = typeof import('gizzycera-core/src/infrastructure/disk/DiskEpisodeFile.ts');

const coreEpisode = (): Promise<CoreEpisode> => import('gizzycera-core/src/presentation/cli/composition/episode.ts');
const coreVideo = (): Promise<CoreVideo> => import('gizzycera-core/src/presentation/cli/composition/video.ts');
const episodeFile = (): Promise<EpisodeFile> => import('gizzycera-core/src/infrastructure/disk/DiskEpisodeFile.ts');

type Issue = Readonly<{ path: readonly PropertyKey[]; message: string }>;
const issuesOf = (error: unknown): readonly Issue[] | undefined => (error as { issues?: readonly Issue[] } | null)?.issues;
const issueLine = ({ path, message }: Issue) => `${path.map(String).join('.') || 'episode.json'}: ${message}`;

/** Core's refusal of an episode as the Studio's readable failure: a schema's issues, or core's own message (a DomainError). */
export function episodeFailure(error: unknown): unknown {
  const issues = issuesOf(error);
  if (issues) return new StudioError('invalid-request', translate('episode.invalid'), issues.map(issueLine));
  if (error instanceof Error && error.name === 'DomainError') return new StudioError('invalid-request', error.message);
  return error;
}

const rethrown = (error: unknown): never => {
  throw episodeFailure(error);
};

/** Core's variant of a cut: part N → `part-N`, the full episode → `episode` (as core's episode render names them). */
export const cutVariant = (cut: RenderCut): string => ('part' in cut ? `part-${cut.part}` : 'episode');

/** Core's episode use cases through its composition point (loaded on first use). */
export class GizzyEpisodeCore implements EpisodeCore {
  async facts(folder: string): Promise<EpisodeFacts | undefined> {
    const json = await new (await episodeFile()).DiskEpisodeFile().read(folder).catch(rethrown);
    if (json === undefined) return undefined;
    const parts = await (await coreEpisode()).episodeStatusOf(folder).catch(rethrown);
    return { parts: structuredClone(parts), missingBlocks: EPISODE_BLOCKS.filter((block) => json.blocks?.[block] === undefined) };
  }

  async publish(folder: string, part: number): Promise<void> {
    await (await coreEpisode()).publishPart(folder, part).catch(rethrown);
  }

  /** Core's save: the schema, then the parts and blocks against the saved script (an episode.json on disk that no longer
   * matches it, after an undo, is replaced). */
  async save(folder: string, episode: unknown): Promise<void> {
    await (await coreEpisode()).saveEpisode(folder, episode).catch(rethrown);
  }

  async outputFiles(cut: RenderCut): Promise<OutputFiles> {
    return (await coreVideo()).outputFilesOf(cutVariant(cut));
  }
}
