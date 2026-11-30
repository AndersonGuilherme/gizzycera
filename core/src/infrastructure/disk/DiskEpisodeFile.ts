import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { EpisodeFile } from '../../application/ports/EpisodeFile.ts';
import type { EpisodeJson } from '../../domain/episode/Episode.ts';
import { episodeSchema } from '../schema/episodeSchema.ts';
import { writeInside } from './atomicWrite.ts';

const FILE = 'episode.json';

/** `episode.json` in the project folder, validated by its schema and written atomically. */
export class DiskEpisodeFile implements EpisodeFile {
  async read(folder: string): Promise<EpisodeJson | undefined> {
    const text = await readFile(join(folder, FILE), 'utf8').catch(() => undefined);
    return text === undefined ? undefined : episodeSchema.parse(JSON.parse(text));
  }

  async write(folder: string, episode: EpisodeJson): Promise<void> {
    const valid = episodeSchema.parse(episode);
    await writeInside(folder, FILE, `${JSON.stringify(valid, null, 2)}\n`);
  }
}
