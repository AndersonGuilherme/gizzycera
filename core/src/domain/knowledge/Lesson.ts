import type { KnowledgeKind } from './KnowledgeKind.ts';

export const SEVERITIES = ['alta', 'media', 'baixa'] as const;
/** How much a broken rule hurts: `alta` breaks the video or the safety, `media` bothers who watches, `baixa` is a detail. */
export type Severity = (typeof SEVERITIES)[number];

export const CHECK_MODES = ['auto', 'revisao'] as const;
/** `auto`: the app measures it (`craft` names the measure); `revisao`: an AI or a person judges it. */
export type CheckMode = (typeof CHECK_MODES)[number];

export const OUTCOMES = ['erro', 'acerto'] as const;
/** Whether the lesson came from something that went wrong or from something that worked and must stay. */
export type Outcome = (typeof OUTCOMES)[number];

export const LESSON_STATUSES = ['ativa', 'substituida'] as const;
export type LessonStatus = (typeof LESSON_STATUSES)[number];

/** What a person tells about a lesson; the ledger gives it its id and status. `replaces`: the id of the lesson it supersedes. */
export type LessonDraft = Readonly<{
  date: string;
  origin: string;
  kinds: readonly KnowledgeKind[];
  outcome: Outcome;
  what: string;
  rule: string;
  why: string;
  check: string;
  checkMode: CheckMode;
  severity: Severity;
  craft?: string;
  replaces?: string;
}>;

/** One lesson of a ledger: never removed; a rule that changed is `substituida`, with `replacedBy` naming the new one. */
export type Lesson = Readonly<Omit<LessonDraft, 'replaces'> & { id: string; status: LessonStatus; replacedBy?: string }>;

/** Severity first (alta before baixa), for whoever reads with little room. */
export const SEVERITY_ORDER: Readonly<Record<Severity, number>> = { alta: 0, media: 1, baixa: 2 };
