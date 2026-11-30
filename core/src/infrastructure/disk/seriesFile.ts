import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Series } from '../../domain/series/Series.ts';
import type { ProblemCollector } from '../schema/errorMessages.ts';
import { seriesSchema } from '../schema/seriesSchema.ts';

async function readText(file: string, path: string, collector: ProblemCollector): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
    collector.add({ file: path, path: '', message: missing ? 'arquivo não encontrado' : `JSON inválido ou ilegível (${String(error)})` });
    return undefined;
  }
}

/**
 * The series a project refers to (`series` of project.json, at most one `../` up from the folder); `undefined` without
 * one, or when the file has problems (reported to the collector under the series file's own path).
 */
export async function readSeries(folder: string, path: string | undefined, collector: ProblemCollector): Promise<Series | undefined> {
  if (path === undefined) return undefined;
  const content = await readText(resolve(folder, path), path, collector);
  if (content === undefined) return undefined;
  const result = seriesSchema.safeParse(content, { reportInput: true });
  if (result.success) return Series.of(result.data);
  collector.addFromZod(path, result.error.issues);
  return undefined;
}
