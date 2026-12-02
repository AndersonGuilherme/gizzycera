import { DomainError } from '../DomainError.ts';
import { KIND_NAMES, kindOfWord, type KnowledgeKind } from './KnowledgeKind.ts';
import { OUTCOMES, SEVERITIES, type LessonDraft } from './Lesson.ts';

/** What a retrospective without its own header falls back on: today's date and the project's kinds. */
export type RetrospectiveDefaults = Readonly<{ date: string; kinds: readonly KnowledgeKind[] }>;
type Fields = Readonly<Record<string, string>>;
type Header = Readonly<{ origin: string; date: string; kinds: readonly KnowledgeKind[] }>;

const LESSON_HEADING = /^## Lição:(.*)$/m;
// "- Campo: valor" lines; the field names a person writes (accents and case ignored).
const FIELD = /^- ([^:]+):(.*)$/gm;
const normalized = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

function fieldsOf(text: string): Fields {
  return Object.fromEntries([...text.matchAll(FIELD)].map(([, name, value]) => [normalized(name!), value!.trim()]));
}

function kindsOf(text: string | undefined, rule: string, fallback: readonly KnowledgeKind[]): readonly KnowledgeKind[] {
  if (text === undefined || text === '') return fallback;
  return text.split(',').map((word) => {
    const kind = kindOfWord(word);
    if (kind === undefined) throw new DomainError(`lição "${rule}": tipo "${word.trim()}" desconhecido (use infantil, historia ou aula)`);
    return kind;
  });
}

function chosen<T extends string>(rule: string, field: Readonly<{ name: string; value?: string; options: readonly T[]; fallback: T }>): T {
  const value = field.value === undefined || field.value === '' ? field.fallback : normalized(field.value);
  if ((field.options as readonly string[]).includes(value)) return value as T;
  throw new DomainError(`lição "${rule}": ${field.name} "${field.value}" inválida (use ${field.options.join(', ')})`);
}

const captured = (pattern: RegExp, text: string): string | undefined => pattern.exec(text)?.[1]?.trim();

function headerOf(text: string, defaults: RetrospectiveDefaults): Header {
  const top = text.split(LESSON_HEADING)[0]!;
  const origin = captured(/^# Retrospectiva\s*[—-]\s*(.+)$/m, top) ?? 'retrospectiva';
  const date = captured(/^Data:\s*(\S+)/m, top) ?? defaults.date;
  return { origin, date, kinds: kindsOf(captured(/^Vale para:\s*(.+)$/m, top), 'cabeçalho', defaults.kinds) };
}

function draftOf(rule: string, body: string, header: Header): LessonDraft {
  const fields = fieldsOf(body);
  const severity = chosen(rule, { name: 'gravidade', value: fields.gravidade, options: SEVERITIES, fallback: 'media' });
  const outcome = chosen(rule, { name: 'resultado', value: fields.resultado, options: OUTCOMES, fallback: 'erro' });
  const replaces = fields.substitui ? { replaces: fields.substitui } : {};
  const kinds = kindsOf(fields['vale para'], rule, header.kinds);
  const texts = { what: fields['o que aconteceu'] ?? '', rule, why: fields['por que'] ?? '', check: fields['como conferir'] ?? '' };
  return { date: header.date, origin: header.origin, kinds, outcome, ...texts, checkMode: 'revisao', severity, ...replaces };
}

/** The lessons of a retrospective (`## Lição: <regra>` sections); a section whose rule is still empty is skipped. */
export function retrospectiveLessons(text: string, defaults: RetrospectiveDefaults): LessonDraft[] {
  const header = headerOf(text, defaults);
  const sections = text.split(/^(?=## Lição:)/m).filter((section) => LESSON_HEADING.test(section));
  const lessons = sections.map((section) => ({ rule: LESSON_HEADING.exec(section)![1]!.trim(), body: section }));
  return lessons.filter(({ rule }) => rule !== '').map(({ rule, body }) => draftOf(rule, body, header));
}

/** The template filled with the origin, the date and the kinds (their pt-BR names). */
export function retrospectiveTemplate(template: string, header: Header): string {
  const kinds = header.kinds.map((kind) => KIND_NAMES[kind]).join(', ');
  return template.replace('{origem}', header.origin).replace('{data}', header.date).replace('{tipos}', kinds);
}
