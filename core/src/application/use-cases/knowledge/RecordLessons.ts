import type { Lesson, LessonDraft } from '../../../domain/knowledge/Lesson.ts';
import type { LessonLedger } from '../../../domain/knowledge/LessonLedger.ts';
import type { LedgerTarget, LessonLedgers } from '../../ports/KnowledgeBase.ts';

/** The lessons just added and the ledger file they went to. */
export type Recorded = Readonly<{ file: string; added: readonly Lesson[] }>;

type Growing = Readonly<{ ledger: LessonLedger; added: readonly Lesson[] }>;

const grown = ({ ledger, added }: Growing, draft: LessonDraft): Growing => {
  const next = ledger.adding(draft);
  return { ledger: next.ledger, added: [...added, next.added] };
};

/**
 * Adds lessons to a ledger (the global one, or a series'): each gets the next id; one that replaces another marks it
 * as superseded. All or nothing: a refused draft writes no lesson.
 */
export class RecordLessons {
  readonly #ledgers: LessonLedgers;

  constructor(ledgers: LessonLedgers) {
    this.#ledgers = ledgers;
  }

  async run(target: LedgerTarget, drafts: readonly LessonDraft[]): Promise<Recorded> {
    const start: Growing = { ledger: await this.#ledgers.read(target), added: [] };
    const { ledger, added } = drafts.reduce(grown, start);
    if (added.length === 0) return { file: '', added };
    return { file: await this.#ledgers.write(target, ledger), added };
  }

  /** Every lesson of a target's ledger (the superseded ones too), for a listing. */
  async lessons(target: LedgerTarget): Promise<readonly Lesson[]> {
    return (await this.#ledgers.read(target)).lessons();
  }
}
