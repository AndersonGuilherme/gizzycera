import type { KnowledgeKind } from './KnowledgeKind.ts';
import type { Lesson, LessonDraft } from './Lesson.ts';
import { lessonId, requireDraft, requireLedger, requireReplaceable } from './ledgerRules.ts';

/** A ledger with the lesson just added to it. */
export type Addition = Readonly<{ ledger: LessonLedger; added: Lesson }>;

// The new lesson, without the draft's `replaces` (the old lesson keeps the link as its `replacedBy`).
function lessonOf(draft: LessonDraft, id: string): Lesson {
  const rest: Record<string, unknown> = { ...draft };
  delete rest.replaces;
  return { id, ...(rest as Omit<LessonDraft, 'replaces'>), status: 'ativa' };
}

const superseded = (lesson: Lesson, by: string): Lesson => ({ ...lesson, status: 'substituida', replacedBy: by });

/**
 * The lessons learned, in the order they were learned. It only grows: adding gives the next id, and a lesson that
 * changed a rule marks the old one as superseded instead of removing it. `prefix`: L for the global ledger, S for a series.
 */
export class LessonLedger {
  readonly #prefix: string;
  readonly #lessons: readonly Lesson[];

  private constructor(prefix: string, lessons: readonly Lesson[]) {
    this.#prefix = prefix;
    this.#lessons = lessons;
  }

  /** A ledger read from its file; refused when an id breaks the sequence or a replacement points nowhere. */
  static of(prefix: string, lessons: readonly Lesson[]): LessonLedger {
    requireLedger(prefix, lessons);
    return new LessonLedger(prefix, lessons);
  }

  prefix(): string {
    return this.#prefix;
  }

  lessons(): readonly Lesson[] {
    return this.#lessons;
  }

  /** The lessons still in force for a kind of project. */
  active(kind: KnowledgeKind): readonly Lesson[] {
    return this.#lessons.filter((lesson) => lesson.status === 'ativa' && lesson.kinds.includes(kind));
  }

  /** This ledger with the draft as its next lesson (and the lesson it replaces marked as superseded). */
  adding(draft: LessonDraft): Addition {
    requireDraft(draft);
    const id = lessonId(this.#prefix, this.#lessons.length + 1);
    const replaced = draft.replaces;
    if (replaced !== undefined) requireReplaceable(this.#lessons, replaced);
    const kept = this.#lessons.map((lesson) => (lesson.id === replaced ? superseded(lesson, id) : lesson));
    const added = lessonOf(draft, id);
    return { ledger: new LessonLedger(this.#prefix, [...kept, added]), added };
  }
}
