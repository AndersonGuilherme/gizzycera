// How a line is said: the voice style of the character plus what the line itself asks for (its expression, its pose,
// its punctuation). The local Qwen voice follows style instructions; without them every line sounds the same (flat).
import { defaultVoiceStyle } from '../cast/voiceStyles.ts';
import type { Expression, Pose } from '../cast/PoseAndExpression.ts';
import type { Language } from '../values/Language.ts';
import { hintsBeside, type Hint } from './directionAxes.ts';

type Code = ReturnType<Language['code']>;
type Spoken = Readonly<{ text(): string; expression(): Expression | undefined; pose(): Pose | undefined; direction?(): string | undefined }>;
/**
 * What the character brings: its voice style and personality (both optional); `paced` (a project with an audience)
 * also asks it for a lively pace.
 */
export type Speaker = Readonly<{ style?: string; personality?: string; paced?: boolean }>;
type Words = Readonly<{ expressions: Partial<Record<Expression, string>>; poses: Partial<Record<Pose, string>>; question: string; exclamation: string; hesitation: string; lead: string; also: string; like: string; paced: string }>;

const WORDS: Readonly<Record<Code, Words>> = {
  'pt-BR': {
    expressions: {
      happy: 'com alegria', excited: 'com empolgação', surprised: 'com surpresa', confused: 'sem entender direito', thinking: 'pensando em voz alta',
      skeptical: 'com desconfiança', worried: 'com preocupação', angry: 'com irritação', scared: 'com medo',
      scrunch: 'rindo, se contorcendo de cócegas', 'squint-happy': 'com um sorriso contente',
    },
    poses: { 'hands-on-mouth': 'baixinho, como quem conta um segredo', celebrate: 'comemorando', 'hand-on-head': 'com aflição', shrug: 'meio sem jeito' },
    question: 'perguntando, com curiosidade, subindo o tom no fim', exclamation: 'com ênfase', hesitation: 'com hesitação nas reticências',
    lead: 'Nesta fala:', also: 'Também:', like: 'como', paced: 'em ritmo de conversa animada, sem arrastar as palavras',
  },
  en: {
    expressions: {
      happy: 'happily', excited: 'excited', surprised: 'surprised', confused: 'puzzled', thinking: 'thinking aloud',
      skeptical: 'skeptical', worried: 'worried', angry: 'annoyed', scared: 'scared',
      scrunch: 'giggling, squirming as if tickled', 'squint-happy': 'contentedly',
    },
    poses: { 'hands-on-mouth': 'softly, like telling a secret', celebrate: 'celebrating', 'hand-on-head': 'distressed', shrug: 'a bit awkward' },
    question: 'asking, curious, rising at the end', exclamation: 'with emphasis', hesitation: 'hesitating at the ellipsis',
    lead: 'In this line:', also: 'Also:', like: 'like', paced: 'at a lively conversational pace, not drawn out',
  },
};

// The ending decides: a question rises; an exclamation (anywhere) stresses; an ellipsis hesitates, except in a paced
// project, where the hesitation made the lines drag (user, 2026-11-29).
function punctuationHints(text: string, words: Words, paced: boolean): Hint[] {
  const trimmed = text.trim();
  if (trimmed.endsWith('?')) return [{ source: 'question', text: words.question }];
  const hesitates = !paced && /\.\.\.|…/.test(trimmed);
  const hints = [/!/.test(trimmed) && { source: 'exclamation', text: words.exclamation }, hesitates && { source: 'hesitation', text: words.hesitation }];
  return hints.filter((hint): hint is Hint => Boolean(hint));
}

// The hint a table gives an expression or a pose, if any.
function felt(source: string | undefined, table: Readonly<Partial<Record<string, string>>>): Hint[] {
  const text = source === undefined ? undefined : table[source];
  return source !== undefined && text ? [{ source, text }] : [];
}

function hintsOf(line: Spoken, words: Words, paced: boolean): Hint[] {
  return [...felt(line.expression(), words.expressions), ...felt(line.pose(), words.poses), ...punctuationHints(line.text(), words, paced)];
}

function baseStyle(speaker: Speaker, language: Language, words: Words): string {
  if (speaker.style) return speaker.style;
  const general = defaultVoiceStyle(language);
  return speaker.personality ? `${general}, ${words.like} ${speaker.personality}` : general;
}

const trimmed = (style: string): string => style.replace(/[.\s]+$/u, '');

// With a direction, it leads; the line's own hints that do not speak to the same sides follow it.
function directed(base: string, direction: string, { words, hints, language }: Readonly<{ words: Words; hints: readonly Hint[]; language: Language }>): string {
  const beside = hintsBeside(hints, direction, language).map((hint) => hint.text);
  const also = beside.length ? ` ${words.also} ${beside.join(', ')}.` : '';
  return `${trimmed(base)}. ${words.lead} ${trimmed(direction)}.${also}`;
}

/**
 * The style instruction of a line: the character's, with the line's direction (when it has one) and its hints after
 * it. A paced speaker's style also asks for a lively pace; unpaced and undirected, the style is exactly as it always was.
 */
export function deliveryStyle(line: Spoken, speaker: Speaker, language: Language): string {
  const words = WORDS[language.code()];
  const character = baseStyle(speaker, language, words);
  const base = speaker.paced === true ? `${trimmed(character)}, ${words.paced}` : character;
  const hints = hintsOf(line, words, speaker.paced === true);
  const direction = line.direction?.();
  if (direction !== undefined) return directed(base, direction, { words, hints, language });
  return hints.length ? `${trimmed(base)}. ${words.lead} ${hints.map((hint) => hint.text).join(', ')}.` : base;
}

const FASTER: ReadonlySet<Expression | undefined> = new Set(['excited', 'angry', 'scared', 'surprised']);
const SLOWER: ReadonlySet<Expression | undefined> = new Set(['thinking', 'worried', 'confused', 'skeptical']);
const STEP = 0.05;

/** The speed of a line for the voices that take one: the project pace, a step up or down by the expression. */
export function deliveryPace(line: Spoken, pace: number): number {
  const expression = line.expression();
  const factor = FASTER.has(expression) ? 1 + STEP : SLOWER.has(expression) ? 1 - STEP : 1;
  return Math.round(pace * factor * 1000) / 1000;
}
