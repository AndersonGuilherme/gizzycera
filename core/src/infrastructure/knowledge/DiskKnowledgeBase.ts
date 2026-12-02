import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { KnowledgeBase, KnowledgePlace, LedgerTarget, LessonLedgers } from '../../application/ports/KnowledgeBase.ts';
import type { KnowledgeKind } from '../../domain/knowledge/KnowledgeKind.ts';
import type { ChecklistItem, KnowledgeDocument, ProjectKnowledge } from '../../domain/knowledge/knowledgeSection.ts';
import type { Lesson } from '../../domain/knowledge/Lesson.ts';
import type { LessonLedger } from '../../domain/knowledge/LessonLedger.ts';
import { jsonFile, ledgerIn, seriesFolderLedger, seriesPlace, seriesSummary, shippedSeriesLedger, writeLedger, type SeriesPlace } from './knowledgeFiles.ts';
import { checklistSchema, knowledgeIndexSchema, parsedKnowledge } from './knowledgeSchemas.ts';

/**
 * `shipped`: the base the app ships (`core/knowledge/`), replaced on every version and maybe read-only; `user`: the
 * person's own knowledge folder (lessons they record without a series).
 */
export type KnowledgeFolders = Readonly<{ shipped: string; user: string }>;

// The prefix of each ledger: the shipped global (L), the person's global (U), a shipped series' (S) and the one next
// to a series file, in the person's folders (P).
type Ledger = Readonly<{ file: string; prefix: 'L' | 'U' | 'S' | 'P' }>;

/**
 * The knowledge base on disk. Reading layers the shipped base, the person's global lessons and the series' lessons
 * (the shipped series ledger and the one next to the series file). Writing never touches the shipped folder unless the
 * target says `shipped` (the team improving the base from the repository).
 */
export class DiskKnowledgeBase implements KnowledgeBase, LessonLedgers {
  readonly #folders: KnowledgeFolders;

  constructor(folders: KnowledgeFolders) {
    this.#folders = folders;
  }

  async forProject(place: KnowledgePlace): Promise<ProjectKnowledge> {
    const series = await seriesPlace(this.#folders.shipped, place);
    const [documents, checklist, lessons, summary] = await Promise.all([this.#documents(place.kind), this.#checklist(place.kind), this.#lessons(place.kind, series), series && seriesSummary(series)]);
    const seriesEntry = series ? { series: { name: series.name, ...(summary ? { summary } : {}) } } : {};
    return { kind: place.kind, documents, ...seriesEntry, checklist, lessons };
  }

  async read(target: LedgerTarget): Promise<LessonLedger> {
    const { file, prefix } = await this.#target(target);
    return ledgerIn(file, prefix);
  }

  async write(target: LedgerTarget, ledger: LessonLedger): Promise<string> {
    const { file } = await this.#target(target);
    await writeLedger(file, ledger);
    return file;
  }

  async template(): Promise<string> {
    return readFile(join(this.#folders.shipped, 'retrospectiva-modelo.md'), 'utf8');
  }

  // The ledger a lesson goes to: the person's (next to the series file, or their global one) unless `shipped`.
  async #target(target: LedgerTarget): Promise<Ledger> {
    const series = await seriesPlace(this.#folders.shipped, target);
    const shippedSeries = series && shippedSeriesLedger(series);
    if (target.shipped === true && shippedSeries !== undefined) return { file: shippedSeries, prefix: 'S' };
    if (series !== undefined) return { file: seriesFolderLedger(series), prefix: 'P' };
    return target.shipped === true ? this.#shippedGlobal() : this.#userGlobal();
  }

  #shippedGlobal = (): Ledger => ({ file: join(this.#folders.shipped, 'lessons.json'), prefix: 'L' });
  #userGlobal = (): Ledger => ({ file: join(this.#folders.user, 'lessons.json'), prefix: 'U' });

  async #documents(kind: KnowledgeKind): Promise<KnowledgeDocument[]> {
    const file = join(this.#folders.shipped, 'index.json');
    const index = parsedKnowledge(knowledgeIndexSchema, await jsonFile(file), file);
    const chosen = index.documents.filter((document) => document.kinds.includes(kind));
    return Promise.all(chosen.map(async (document) => ({ file: document.file, text: (await readFile(join(this.#folders.shipped, document.file), 'utf8')).trim() })));
  }

  async #checklist(kind: KnowledgeKind): Promise<ChecklistItem[]> {
    const file = join(this.#folders.shipped, 'checklist.json');
    return parsedKnowledge(checklistSchema, await jsonFile(file), file).items.filter((item) => item.kinds.includes(kind));
  }

  // The most specific first: the series folder's, the shipped series', the person's global, the shipped global.
  async #lessons(kind: KnowledgeKind, series: SeriesPlace | undefined): Promise<Lesson[]> {
    const shippedSeries = series && shippedSeriesLedger(series);
    const ledgers: Ledger[] = [
      ...(series ? [{ file: seriesFolderLedger(series), prefix: 'P' as const }] : []),
      ...(shippedSeries ? [{ file: shippedSeries, prefix: 'S' as const }] : []),
      this.#userGlobal(), this.#shippedGlobal(),
    ];
    const read = await Promise.all(ledgers.map(({ file, prefix }) => ledgerIn(file, prefix)));
    return read.flatMap((ledger) => ledger.active(kind));
  }
}
