import { dirname, resolve } from 'node:path';
import { Series } from '../../domain/series/Series.ts';
import type { ProblemCollector } from '../schema/errorMessages.ts';
import { seriesSchema } from '../schema/seriesSchema.ts';
import { readValidated } from './fileReading.ts';

/**
 * The series a project refers to (`series` of project.json, at most one `../` up from the folder); `undefined` without
 * one, or when the file has problems (reported to the collector under the series file's own path). The file may live in
 * the project's parent folder, but a link that takes it out of that parent is refused.
 */
export async function readSeries(folder: string, path: string | undefined, collector: ProblemCollector): Promise<Series | undefined> {
  if (path === undefined) return undefined;
  const source = { folder: dirname(resolve(folder)), file: resolve(folder, path), collector, label: path };
  const json = await readValidated(source, seriesSchema);
  return json ? Series.of(json) : undefined;
}
