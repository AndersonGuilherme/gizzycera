import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { LedgerTarget } from '../../application/ports/KnowledgeBase.ts';
import { DomainError } from '../../domain/DomainError.ts';
import { LessonLedger } from '../../domain/knowledge/LessonLedger.ts';
import { ledgerSchema, parsedKnowledge } from './knowledgeSchemas.ts';

const exists = (path: string) => access(path).then(() => true, () => false);

/** A JSON file of the base, parsed; a problem names the file. */
export async function jsonFile(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: não foi possível ler (${(error as Error).message})`);
  }
}

/** The ledger in `file` (empty, with that prefix, when the file is not there yet); refused when broken, naming the file. */
export async function ledgerIn(file: string, prefix: string): Promise<LessonLedger> {
  if (!(await exists(file))) return LessonLedger.of(prefix, []);
  const json = parsedKnowledge(ledgerSchema, await jsonFile(file), file);
  try {
    return LessonLedger.of(prefix, json.lessons);
  } catch (error) {
    throw error instanceof DomainError ? new DomainError(`${file}: ${error.message}`) : error;
  }
}

export async function writeLedger(file: string, ledger: LessonLedger): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify({ version: 1, lessons: ledger.lessons() }, null, 2)}\n`, 'utf8');
}

/** The folder name of a series in the base: its name in lower case, without accents, words joined by hyphens. */
export const seriesSlug = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A series as the base finds it: its name, and its folder in the base when the base ships one for it. */
export type SeriesPlace = Readonly<{ name: string; file: string; shipped?: string }>;

/** The series a target names (`undefined` without one, or when its file cannot be read as a series). */
export async function seriesPlace(knowledge: string, target: LedgerTarget): Promise<SeriesPlace | undefined> {
  if (target.series === undefined) return undefined;
  const file = resolve(target.project ?? '.', target.series);
  const json = (await jsonFile(file).catch(() => undefined)) as { name?: unknown } | undefined;
  if (typeof json?.name !== 'string') return undefined;
  const folder = join(knowledge, 'series', seriesSlug(json.name));
  return { name: json.name, file, ...((await exists(folder)) ? { shipped: folder } : {}) };
}

/** The lessons a person keeps for a series: `lessons.json` next to the series file (in the person's own folders). */
export const seriesFolderLedger = (series: SeriesPlace) => join(dirname(series.file), 'lessons.json');

/** The lessons the base ships for a series (read-only in the installed app), when it ships the series. */
export const shippedSeriesLedger = (series: SeriesPlace) => (series.shipped === undefined ? undefined : join(series.shipped, 'lessons.json'));

/** The series summary the base ships (`serie.md`), when there is one. */
export async function seriesSummary(series: SeriesPlace): Promise<string | undefined> {
  const file = series.shipped === undefined ? undefined : join(series.shipped, 'serie.md');
  return file !== undefined && (await exists(file)) ? (await readFile(file, 'utf8')).trim() : undefined;
}
