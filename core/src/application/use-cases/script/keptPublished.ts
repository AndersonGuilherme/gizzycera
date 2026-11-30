import type { EpisodeJson, PartJson, Published } from '../../../domain/episode/episodeTypes.ts';
import type { ProjectFiles, ProjectFolder } from '../../ports/ProjectFolder.ts';

type Json = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isPublished = (value: unknown): value is Published =>
  isObject(value) && ['at', 'lines', 'voices'].every((key) => typeof value[key] === 'string');

// The published record of each part id of the old episode.json (anything malformed is left out).
function publishedById(old: unknown): ReadonlyMap<string, Published> {
  const parts = isObject(old) && Array.isArray(old.parts) ? old.parts.filter(isObject) : [];
  return new Map(parts.flatMap((part) => (typeof part.id === 'string' && isPublished(part.published) ? [[part.id, part.published] as const] : [])));
}

function withPublished(episode: EpisodeJson, records: ReadonlyMap<string, Published>): EpisodeJson {
  const parts = episode.parts.map((part): PartJson => {
    const published = records.get(part.id);
    return published ? { ...part, status: 'published', published } : part;
  });
  return { ...episode, parts };
}

/**
 * The files to save into a folder that may already hold an episode: a part whose id was published keeps its record
 * (the check then says whether its lines changed since), so regenerating never forgets what is out there.
 */
export async function keptPublished(folder: ProjectFolder, path: string, files: ProjectFiles): Promise<ProjectFiles> {
  if (files.episode === undefined) return files;
  const records = publishedById(await folder.storedEpisode(path));
  return records.size === 0 ? files : { ...files, episode: withPublished(files.episode, records) };
}
