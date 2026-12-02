import { DomainError } from '../DomainError.ts';
import type { Lesson, LessonDraft } from './Lesson.ts';

/** The id of the n-th lesson (from 1) of a ledger with that prefix: L001, S012... */
export const lessonId = (prefix: string, position: number): string => `${prefix}${String(position).padStart(3, '0')}`;

// The ids must be the ledger's sequence: a repeated id or a gap means a lesson was copied over or deleted.
function requireSequence(prefix: string, lessons: readonly Lesson[]): void {
  const wrong = lessons.findIndex((lesson, index) => lesson.id !== lessonId(prefix, index + 1));
  if (wrong < 0) return;
  const expected = lessonId(prefix, wrong + 1);
  throw new DomainError(`livro de lições: esperava ${expected} na posição ${wrong + 1} e veio ${lessons[wrong]!.id} (as lições nunca se apagam e os ids seguem em sequência)`);
}

// An active lesson points nowhere; a superseded one points to a lesson of the same ledger.
function replacementProblem(lesson: Lesson, ids: ReadonlySet<string>): string | undefined {
  const by = lesson.replacedBy;
  if (lesson.status === 'ativa') return by === undefined ? undefined : `${lesson.id}: uma lição ativa não tem replacedBy`;
  if (by === undefined) return `${lesson.id}: uma lição substituída precisa de replacedBy`;
  return ids.has(by) ? undefined : `${lesson.id}: substituída por ${by}, que não está no livro`;
}

/** Refuses a ledger whose ids break the sequence or whose replacements point nowhere. */
export function requireLedger(prefix: string, lessons: readonly Lesson[]): void {
  requireSequence(prefix, lessons);
  const ids = new Set(lessons.map(({ id }) => id));
  const problem = lessons.map((lesson) => replacementProblem(lesson, ids)).find((found) => found !== undefined);
  if (problem !== undefined) throw new DomainError(`livro de lições: ${problem}`);
}

/** Refuses a draft without a rule or with a date that is not AAAA-MM-DD. */
export function requireDraft(draft: LessonDraft): void {
  if (draft.rule.trim() === '') throw new DomainError('lição sem regra: escreva a regra numa frase');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) throw new DomainError(`data "${draft.date}" inválida: use AAAA-MM-DD`);
}

/** Refuses replacing a lesson that is not there or that another lesson already superseded. */
export function requireReplaceable(lessons: readonly Lesson[], id: string): void {
  const old = lessons.find((lesson) => lesson.id === id);
  if (old === undefined) throw new DomainError(`a lição ${id} não está neste livro`);
  if (old.status === 'substituida') throw new DomainError(`a lição ${id} já foi substituída por ${old.replacedBy}`);
}
