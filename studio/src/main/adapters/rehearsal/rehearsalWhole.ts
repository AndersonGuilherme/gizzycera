// The rehearsal answer of a whole episode (an idea with `episode: { mode: 'whole' }`): the story wrapped in its blocks,
// as the long-episode guide asks for: the hook opening the first scene, the title card, then the closing question.
import type { IdeaFields } from '../../../shared/projects.ts';

type Line = Readonly<Record<string, unknown>>;
export type RehearsalAnswer = Readonly<{ project: unknown; cast: readonly unknown[]; script: Readonly<{ chapters: readonly string[]; lines: readonly Line[] }> }>;

const TEXTS = {
  'pt-BR': { hook: 'Ninguém imaginava o que ia acontecer hoje!', question: 'O que vai acontecer?', closing: 'E você, o que faria no lugar deles?' },
  en: { hook: 'Nobody imagined what would happen today!', question: 'What will happen?', closing: 'And you, what would you do in their place?' },
} as const;

const range = (id: string) => ({ from: id, to: id });

/** The answer as it is, or, for a whole episode, with its hook, title card and closing lines and the blocks naming them. */
export function withWholeEpisode(idea: IdeaFields, answer: RehearsalAnswer): RehearsalAnswer | (RehearsalAnswer & Readonly<{ episode: unknown }>) {
  if (idea.episode?.mode !== 'whole') return answer;
  const texts = TEXTS[idea.language];
  const { chapters, lines } = answer.script;
  const hook = { id: 'h1', chapter: 1, speaker: 'narrator', text: texts.hook, scene: lines[0]?.scene };
  const title = { id: 't1', chapter: 1, speaker: 'narrator', text: texts.question, scene: { type: 'series-title', question: texts.question } };
  const closing = { id: 'c1', chapter: chapters.length, speaker: 'narrator', text: texts.closing };
  const episode = { hook: range('h1'), title: range('t1'), closing: range('c1') };
  return { ...answer, script: { chapters, lines: [hook, title, ...lines, closing] }, episode };
}
