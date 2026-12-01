import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { DomainError } from '../../domain/DomainError.ts';
import { Episode, type EpisodeJson } from '../../domain/episode/Episode.ts';
import { ProblemCollector } from '../schema/errorMessages.ts';
import { episodeSchema } from '../schema/episodeSchema.ts';
import { scriptSchema, type ScriptJson } from '../schema/scriptSchema.ts';
import { readValidated } from './fileReading.ts';

const FILE = 'episode.json';
const exists = (path: string) => access(path).then(() => true, () => false);

function reported(error: unknown, collector: ProblemCollector): undefined {
  if (!(error instanceof DomainError)) throw error;
  collector.add({ file: FILE, path: '', message: error.message });
  return undefined;
}

function build(json: EpisodeJson, script: ScriptJson, collector: ProblemCollector): Episode | undefined {
  try {
    return Episode.of(json, script.lines.map((line) => line.id));
  } catch (error) {
    return reported(error, collector);
  }
}

/** The episode of the project folder; `undefined` without `episode.json` (or when it has problems, reported to the collector). */
export async function readEpisode(folder: string, script: ScriptJson, collector: ProblemCollector): Promise<Episode | undefined> {
  if (!(await exists(join(folder, FILE)))) return undefined;
  const json = await readValidated({ folder, file: FILE, collector }, episodeSchema);
  return json ? build(json, script, collector) : undefined;
}

/**
 * The line ids of the folder's saved script.json, in order (its schema checked; a problem fails as the project's). Only
 * the script: an episode.json that no longer matches it (after an undo) is what a new one replaces.
 */
export async function savedLineIds(folder: string): Promise<readonly string[]> {
  const collector = new ProblemCollector();
  const script = await readValidated({ folder, file: 'script.json', collector }, scriptSchema);
  if (!script) return collector.fail();
  return script.lines.map((line) => line.id);
}
