// Part of the composition point (see composition.ts): the episode use cases on the project folder.
import { PublishPart } from '../../../application/use-cases/episode/PublishPart.ts';
import { episodeStatus, type PartView } from '../../../application/use-cases/episode/EpisodeStatus.ts';
import { Episode, type EpisodeJson } from '../../../domain/episode/Episode.ts';
import { DiskEpisodeFile } from '../../../infrastructure/disk/DiskEpisodeFile.ts';
import { DiskVoiceStore } from '../../../infrastructure/disk/DiskVoiceStore.ts';
import { episodeSchema } from '../../../infrastructure/schema/episodeSchema.ts';
import { projectRepository } from '../composition.ts';

const file = new DiskEpisodeFile();

export const publishPart = (folder: string, number: number): Promise<PartView> =>
  new PublishPart({ repository: projectRepository(), store: (where) => new DiskVoiceStore(where), file }).run(folder, number);

export async function episodeStatusOf(folder: string): Promise<readonly PartView[]> {
  return episodeStatus(await projectRepository().load(folder), new DiskVoiceStore(folder));
}

/** Validates the JSON (the schema, then the parts against the saved script) and writes it as the folder's `episode.json`. */
export async function saveEpisode(folder: string, json: unknown): Promise<void> {
  const valid: EpisodeJson = episodeSchema.parse(json);
  const project = await projectRepository().load(folder);
  Episode.of(valid, project.script().lines().each().map((line) => line.id()));
  await file.write(folder, valid);
}
