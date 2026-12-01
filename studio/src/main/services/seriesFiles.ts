import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ProblemCollector } from 'gizzycera-core/src/infrastructure/schema/errorMessages.ts';
import { seriesSchema } from 'gizzycera-core/src/infrastructure/schema/seriesSchema.ts';
import { SERIES_ID, type SeriesJson } from '../../shared/series.ts';
import type { ProjectDisk } from '../ports/ProjectDisk.ts';
import { translate } from '../text.ts';
import { StudioError } from './StudioError.ts';

/** The series checked by core's schema, or core's problems, one line each (`gauges: deve ser no máximo 3`). */
export function seriesProblems(json: unknown): Readonly<{ series?: SeriesJson; problems: readonly string[] }> {
  const parsed = seriesSchema.safeParse(json, { reportInput: true });
  if (parsed.success) return { series: parsed.data as SeriesJson, problems: [] };
  const collector = new ProblemCollector();
  collector.addFromZod('', parsed.error.issues);
  return { problems: collector.problems().map(({ path, message }) => (path ? `${path}: ${message}` : message)) };
}

/** The series core accepts; otherwise an `invalid-request` with core's messages. */
export function validSeries(json: unknown): SeriesJson {
  const { series, problems } = seriesProblems(json);
  if (series) return series;
  throw new StudioError('invalid-request', translate('series.invalid', { problems: problems.join('; ') }), problems);
}

/** The ids of the series files of the folder (`<id>.json` with a plain id); none when the folder does not exist. */
export async function seriesIds(folder: string): Promise<readonly string[]> {
  const names = await readdir(folder).catch(() => []);
  return names.filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -'.json'.length)).filter((id) => SERIES_ID.test(id));
}

/** `<slug>`, or `<slug>-2`, `<slug>-3`... when that file already exists: a new series never lands on another. */
export async function freeSeriesId(disk: ProjectDisk, folder: string, slug: string): Promise<string> {
  const free = async (attempt: number): Promise<string> => {
    const id = attempt === 1 ? slug : `${slug}-${attempt}`;
    return (await disk.exists(join(folder, `${id}.json`))) ? free(attempt + 1) : id;
  };
  return free(1);
}
