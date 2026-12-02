import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { KnowledgeBase, KnowledgePlace, LedgerTarget, LessonLedgers } from '../../application/ports/KnowledgeBase.ts';
import type { KnowledgeKind } from '../../domain/knowledge/KnowledgeKind.ts';
import type { ChecklistItem, KnowledgeDocument, ProjectKnowledge } from '../../domain/knowledge/knowledgeSection.ts';
import type { LessonLedger } from '../../domain/knowledge/LessonLedger.ts';
import { jsonFile, ledgerIn, seriesLedgerFile, seriesPlace, seriesSummary, writeLedger, type SeriesPlace } from './knowledgeFiles.ts';
import { checklistSchema, knowledgeIndexSchema, parsedKnowledge } from './knowledgeSchemas.ts';

const GLOBAL_PREFIX = 'L';
const SERIES_PREFIX = 'S';

/** The knowledge base in a folder (`core/knowledge/`), with the series ledgers it ships and the ones next to series files. */
export class DiskKnowledgeBase implements KnowledgeBase, LessonLedgers {
  readonly #folder: string;

  constructor(folder: string) {
    this.#folder = folder;
  }

  async forProject(place: KnowledgePlace): Promise<ProjectKnowledge> {
    const series = await seriesPlace(this.#folder, place);
    const [documents, checklist, lessons, summary] = await Promise.all([this.#documents(place.kind), this.#checklist(place.kind), this.#lessons(place.kind, series), series && seriesSummary(series)]);
    const seriesEntry = series ? { series: { name: series.name, ...(summary ? { summary } : {}) } } : {};
    return { kind: place.kind, documents, ...seriesEntry, checklist, lessons };
  }

  async read(target: LedgerTarget): Promise<LessonLedger> {
    const series = await seriesPlace(this.#folder, target);
    return series ? ledgerIn(seriesLedgerFile(series), SERIES_PREFIX) : this.#global();
  }

  async write(target: LedgerTarget, ledger: LessonLedger): Promise<string> {
    const series = await seriesPlace(this.#folder, target);
    const file = series ? seriesLedgerFile(series) : join(this.#folder, 'lessons.json');
    await writeLedger(file, ledger);
    return file;
  }

  async template(): Promise<string> {
    return readFile(join(this.#folder, 'retrospectiva-modelo.md'), 'utf8');
  }

  async #documents(kind: KnowledgeKind): Promise<KnowledgeDocument[]> {
    const file = join(this.#folder, 'index.json');
    const index = parsedKnowledge(knowledgeIndexSchema, await jsonFile(file), file);
    const chosen = index.documents.filter((document) => document.kinds.includes(kind));
    return Promise.all(chosen.map(async (document) => ({ file: document.file, text: (await readFile(join(this.#folder, document.file), 'utf8')).trim() })));
  }

  async #checklist(kind: KnowledgeKind): Promise<ChecklistItem[]> {
    const file = join(this.#folder, 'checklist.json');
    return parsedKnowledge(checklistSchema, await jsonFile(file), file).items.filter((item) => item.kinds.includes(kind));
  }

  // The series' own lessons first, then the global ones: all active and of the project's kind.
  async #lessons(kind: KnowledgeKind, series: SeriesPlace | undefined) {
    const own = series ? (await ledgerIn(seriesLedgerFile(series), SERIES_PREFIX)).active(kind) : [];
    return [...own, ...(await this.#global()).active(kind)];
  }

  #global(): Promise<LessonLedger> {
    return ledgerIn(join(this.#folder, 'lessons.json'), GLOBAL_PREFIX);
  }
}
