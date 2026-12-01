import { readFile } from 'node:fs/promises';
import { translate } from '../text.ts';

type Inside = typeof import('gizzycera-core/src/infrastructure/disk/insideProject.ts');
const coreInside = (): Promise<Inside> => import('gizzycera-core/src/infrastructure/disk/insideProject.ts');

/** episode.json as it was before a run (raw, written back when the step is undone), or why it could not be kept. */
export type EpisodeBefore = Readonly<{ episodeBefore?: unknown; episodeBeforeProblem?: string }>;

/**
 * Reads the project's episode.json the way core reads project files (never through a link that leads out of the
 * folder). A file that cannot be read is said, not swallowed: undo of that step will not bring the episode back.
 */
export async function episodeBeforeOf(folder: string): Promise<EpisodeBefore> {
  try {
    const path = (await coreInside()).realPathInside(folder, 'episode.json');
    return { episodeBefore: JSON.parse(await readFile(path, 'utf8')) as unknown };
  } catch (error) {
    return { episodeBeforeProblem: translate('scriptAi.episodeBeforeUnread', { reason: error instanceof Error ? error.message : String(error) }) };
  }
}
