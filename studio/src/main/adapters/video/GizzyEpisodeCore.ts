import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RenderCut } from '../../../shared/contract.ts';
import { EPISODE_BLOCKS } from '../../../shared/episode.ts';
import type { EpisodeCore, EpisodeFacts } from '../../ports/EpisodeCore.ts';
import type { OutputFiles } from '../../ports/VideoCore.ts';
import { StudioError } from '../../services/StudioError.ts';
import { translate } from '../../text.ts';

type CoreEpisode = typeof import('gizzycera-core/src/presentation/cli/composition/episode.ts');
type CoreVideo = typeof import('gizzycera-core/src/presentation/cli/composition/video.ts');
type EpisodeFile = typeof import('gizzycera-core/src/infrastructure/disk/DiskEpisodeFile.ts');
type EpisodeModel = typeof import('gizzycera-core/src/domain/episode/Episode.ts');
type EpisodeSchema = typeof import('gizzycera-core/src/infrastructure/schema/episodeSchema.ts');

const coreEpisode = (): Promise<CoreEpisode> => import('gizzycera-core/src/presentation/cli/composition/episode.ts');
const coreVideo = (): Promise<CoreVideo> => import('gizzycera-core/src/presentation/cli/composition/video.ts');
const episodeFile = (): Promise<EpisodeFile> => import('gizzycera-core/src/infrastructure/disk/DiskEpisodeFile.ts');
const episodeModel = (): Promise<EpisodeModel> => import('gizzycera-core/src/domain/episode/Episode.ts');
const episodeSchema = (): Promise<EpisodeSchema> => import('gizzycera-core/src/infrastructure/schema/episodeSchema.ts');

// The line ids of the saved script.json, in order (none when it has no lines: then every part is refused by name).
async function savedLineIds(folder: string): Promise<readonly string[]> {
  const script = JSON.parse(await readFile(join(folder, 'script.json'), 'utf8')) as { lines?: unknown };
  const lines = Array.isArray(script.lines) ? (script.lines as ReadonlyArray<{ id?: unknown }>) : [];
  return lines.map(({ id }) => String(id));
}

// core's saveEpisode, checked against the saved script only: it loads the whole project, episode.json included, so it
// refuses to replace an episode.json that names lines an undo took out of the script (the very one being replaced).
type ValidEpisode = ReturnType<EpisodeSchema['episodeSchema']['parse']>;

async function checkedEpisode(folder: string, episode: unknown): Promise<ValidEpisode> {
  const valid = (await episodeSchema()).episodeSchema.parse(episode);
  (await episodeModel()).Episode.of(valid, await savedLineIds(folder));
  return valid;
}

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

  /** The schema, then the parts and blocks against the saved script; the episode.json on disk need not match it. */
  async save(folder: string, episode: unknown): Promise<void> {
    const valid = await checkedEpisode(folder, episode).catch(rethrown);
    await new (await episodeFile()).DiskEpisodeFile().write(folder, valid);
  }

  async outputFiles(cut: RenderCut): Promise<OutputFiles> {
    return (await coreVideo()).outputFilesOf(cutVariant(cut));
  }
}
