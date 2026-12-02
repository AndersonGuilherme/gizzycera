import { spokenWords } from './textMeasures.ts';

// Common words of each language that the project's language does not use as words of its own: a heuristic, not a
// translator. Words that pt-BR also says ("sei", "deus", "ego", "in", "non") are left out on purpose.
const MARKERS: Readonly<Record<string, ReadonlySet<string>>> = {
  en: new Set(['the', 'you', 'what', 'is', 'are', 'this', 'with', 'and', 'of', 'my', 'your', 'hello', 'please', 'thank']),
  it: new Set(['chi', 'che', 'è', 'sono', 'della', 'questo', 'perché', 'grazie', 'buongiorno', 'gli', 'il', 'lei', 'signore']),
  la: new Set(['et', 'est', 'ad', 'dominus', 'pax', 'vobis', 'sum', 'quod', 'mea', 'culpa', 'ergo']),
  es: new Set(['el', 'usted', 'gracias', 'hola', 'qué', 'señor', 'estoy', 'pero', 'muy', 'yo']),
  fr: new Set(['le', 'les', 'je', 'vous', 'bonjour', 'merci', 'oui', 'avec', "c'est"]),
  'pt-BR': new Set(['não', 'você', 'obrigado', 'obrigada', 'é', 'eu', 'com', 'uma', 'olá', 'que']),
};

const bare = (word: string) => word.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}']+$/gu, '');

// A line is in a language when two of its words are markers of it, or half of a short line is.
const isIn = (words: readonly string[], markers: ReadonlySet<string>): boolean => {
  const found = words.filter((word) => markers.has(word)).length;
  return found >= 2 || (found > 0 && found / words.length >= 0.5);
};

/** The other language a line seems to be in (`it`, `la`, `en`...), or `undefined` when it reads as the project's own. */
export function foreignLanguageOf(text: string, projectLanguage: string): string | undefined {
  const words = spokenWords(text).map(bare);
  const others = Object.entries(MARKERS).filter(([language]) => language !== projectLanguage);
  return others.find(([, markers]) => isIn(words, markers))?.[0];
}
