import type { KnowledgeKind } from '../../domain/knowledge/KnowledgeKind.ts';
import type { ProjectKnowledge } from '../../domain/knowledge/knowledgeSection.ts';
import type { LessonLedger } from '../../domain/knowledge/LessonLedger.ts';

/**
 * Where a project stands for the knowledge base: its kind and, when it has one, its series (`series`, the path in
 * project.json, relative to the `project` folder; or an absolute path).
 */
export type KnowledgePlace = Readonly<{ kind: KnowledgeKind; project?: string; series?: string }>;

/** What the app has learned (`core/knowledge/`): the documents, the checklist and the lessons of a project's kind. */
export interface KnowledgeBase {
  /** The documents and checklist items of the kind and the active lessons: the series' own first, then the global ones. */
  forProject(place: KnowledgePlace): Promise<ProjectKnowledge>;
}

/**
 * Which ledger a lesson goes to: the series' (a series file path, absolute or from `project`: the ledger next to it) or,
 * without one, the person's global ledger. `shipped`: the base the app ships instead (its global ledger, or the ledger
 * it ships for that series): only for the team improving the base from the repository, since the installed app
 * replaces that folder on every version.
 */
export type LedgerTarget = Readonly<{ project?: string; series?: string; shipped?: boolean }>;

/** The ledgers that lessons are added to. */
export interface LessonLedgers {
  /** The ledger of the target (an empty one when the series has none yet). */
  read(target: LedgerTarget): Promise<LessonLedger>;
  /** Writes the ledger back and says the file it went to. */
  write(target: LedgerTarget, ledger: LessonLedger): Promise<string>;
  /** The retrospective template (`retrospectiva-modelo.md`). */
  template(): Promise<string>;
}
