import type { Audience } from '../project/Audience.ts';
import type { Format } from '../project/ProjectProfile.ts';

/** What a piece of knowledge is for: a kids story, a story for the general audience, or a course lesson. */
export const KNOWLEDGE_KINDS = ['kids', 'story', 'course'] as const;
export type KnowledgeKind = (typeof KNOWLEDGE_KINDS)[number];

/** The kind of a project: a lesson is a course; a story is for kids when its audience (or its series') is `kids`. */
export function knowledgeKindOf(format: Format, audience?: Audience): KnowledgeKind {
  if (format === 'lesson') return 'course';
  return audience === 'kids' ? 'kids' : 'story';
}

// The words a person writes in a retrospective or on the command line (pt-BR), and the kinds' own ids.
const KIND_WORDS: Readonly<Record<string, KnowledgeKind>> = {
  infantil: 'kids', kids: 'kids', historia: 'story', 'história': 'story', story: 'story', adulto: 'story', aula: 'course', aulas: 'course', curso: 'course', course: 'course',
};

/** The kind a word names (case and spaces ignored), or `undefined` for a word that names none. */
export function kindOfWord(word: string): KnowledgeKind | undefined {
  return KIND_WORDS[word.trim().toLowerCase()];
}

/** The pt-BR name of a kind, as the commands print it. */
export const KIND_NAMES: Readonly<Record<KnowledgeKind, string>> = { kids: 'infantil', story: 'história', course: 'aula' };
