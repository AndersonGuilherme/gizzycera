import type { CheckMode, Lesson } from './Lesson.ts';
import type { KnowledgeKind } from './KnowledgeKind.ts';
import { fitting, type Piece } from './knowledgeBudget.ts';

/** One document of the base (`core/knowledge/<file>`), already chosen for the project's kind. */
export type KnowledgeDocument = Readonly<{ file: string; text: string }>;
/** One item of the review checklist: `auto` items have a measure (`craft`), `revisao` items are judged. */
export type ChecklistItem = Readonly<{ id: string; area: string; question: string; kinds: readonly KnowledgeKind[]; mode: CheckMode; craft?: string }>;

/**
 * What a project gets from the knowledge base: the documents, the checklist items and the active lessons of its kind,
 * the lessons in layered order (the series' own first, then the global ones); `series` when the project has one.
 */
export type ProjectKnowledge = Readonly<{
  kind: KnowledgeKind;
  documents: readonly KnowledgeDocument[];
  series?: Readonly<{ name: string; summary?: string }>;
  checklist: readonly ChecklistItem[];
  lessons: readonly Lesson[];
}>;

/** How many characters the knowledge may take in a prompt (about 8 000 tokens). */
export const KNOWLEDGE_BUDGET = 32_000;

const INTRO = [
  '# Knowledge base',
  'What Gizzycera has learned for this kind of project (kind: {kind}). Follow it while writing: these are craft rules and lessons from real episodes, so never repeat an old mistake.',
  'The format guide and the JSON schema still decide the technical form of the answer, and the idea\'s target duration wins over any reference duration given here.',
].join('\n');

const pushed = (text: string) => text.replace(/^#/gm, '###');
const MODE_NAMES: Readonly<Record<CheckMode, string>> = { auto: 'auto', revisao: 'revisão' };
const itemLine = (item: ChecklistItem) => `- [${MODE_NAMES[item.mode]}] ${item.question} (${item.id})`;
/** A lesson as one line of the prompt: its id, severity, rule and how it is checked. */
export const lessonLine = (lesson: Lesson) => `- ${lesson.id} (${lesson.severity}): ${lesson.rule} Conferir: ${lesson.check}`;

const LESSON_PRIORITY: Readonly<Record<Lesson['severity'], number>> = { alta: 1, media: 4, baixa: 5 };

function seriesPieces(knowledge: ProjectKnowledge): Piece[] {
  const series = knowledge.series;
  if (series?.summary === undefined) return [];
  return [{ kind: 'other', order: 100, priority: 0, text: `## Série: ${series.name}\n${pushed(series.summary)}` }];
}

function checklistPieces(items: readonly ChecklistItem[]): Piece[] {
  if (items.length === 0) return [];
  const text = ['## Checklist de revisão (auto: o app mede; revisão: julgue você)', ...items.map(itemLine)].join('\n');
  return [{ kind: 'other', order: 200, priority: 2, text }];
}

function lessonPieces(lessons: readonly Lesson[]): Piece[] {
  if (lessons.length === 0) return [];
  const heading: Piece = { kind: 'other', order: 300, priority: 0, text: '## Lições aprendidas (não repita estes erros; mantenha os acertos)' };
  return [heading, ...lessons.map((lesson, index): Piece => ({ kind: 'lesson', order: 301 + index, priority: LESSON_PRIORITY[lesson.severity], text: lessonLine(lesson) }))];
}

const documentPieces = (documents: readonly KnowledgeDocument[]): Piece[] =>
  documents.map((document, index) => ({ kind: 'document', order: index, priority: 3, text: pushed(document.text) }));

function leftOutLine(left: Readonly<{ lessons: number; documents: number }>): string[] {
  if (left.lessons + left.documents === 0) return [];
  return [`(${left.lessons} lição(ões) e ${left.documents} documento(s) ficaram de fora pelo limite de tamanho.)`];
}

/** The prompt section of the knowledge, kept within `budget` characters (the least important pieces left out first). */
export function knowledgeSection(knowledge: ProjectKnowledge, budget: number = KNOWLEDGE_BUDGET): string {
  const pieces = [...documentPieces(knowledge.documents), ...seriesPieces(knowledge), ...checklistPieces(knowledge.checklist), ...lessonPieces(knowledge.lessons)];
  const intro = INTRO.replace('{kind}', knowledge.kind);
  const { kept, left } = fitting(pieces, budget - intro.length - 200);
  const body = [...kept.map(({ text }) => text), ...leftOutLine(left)].join('\n\n');
  return `${intro}\n<knowledge-base>\n${body}\n</knowledge-base>`;
}
