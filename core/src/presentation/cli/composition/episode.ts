// Part of the composition point (see composition.ts): the episode use cases on the project folder.
import { PublishPart } from '../../../application/use-cases/episode/PublishPart.ts';
import { RenderEpisode, type EpisodeRender, type EpisodeTarget } from '../../../application/use-cases/episode/RenderEpisode.ts';
import { episodeStatus, type PartView } from '../../../application/use-cases/episode/EpisodeStatus.ts';
import { Episode, type EpisodeJson } from '../../../domain/episode/Episode.ts';
import { DiskEpisodeFile } from '../../../infrastructure/disk/DiskEpisodeFile.ts';
import { DiskRenderLedger } from '../../../infrastructure/disk/DiskRenderLedger.ts';
import { DiskVoiceStore } from '../../../infrastructure/disk/DiskVoiceStore.ts';
import { SrtCaptionWriter } from '../../../infrastructure/disk/SrtCaptionWriter.ts';
import { episodeSchema } from '../../../infrastructure/schema/episodeSchema.ts';
import { buildTimeline, checkProject, musicLibrary, projectRepository, remotionRenderer } from '../composition.ts';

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

/** `signal` cancels the render; `onProgress` receives the done fraction (0 to 1). */
export type EpisodeRenderOptions = Readonly<{ signal?: AbortSignal; onProgress?: (fraction: number) => void }>;

/** Renders part N (9:16) or the full episode (16:9) of the folder, checked first; an output whose props did not change is skipped. */
export async function renderEpisode(folder: string, target: EpisodeTarget, options: EpisodeRenderOptions = {}): Promise<EpisodeRender> {
  const project = await projectRepository().load(folder);
  const dependencies = { build: buildTimeline(folder), renderer: remotionRenderer(folder, options.signal), captions: new SrtCaptionWriter() };
  const useCase = new RenderEpisode({ ...dependencies, ledger: new DiskRenderLedger(), music: musicLibrary(), check: checkProject() });
  return useCase.run(folder, project, { target, onProgress: options.onProgress });
}
