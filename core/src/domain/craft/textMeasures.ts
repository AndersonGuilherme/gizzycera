// Measures of a line's text, for the craft checks: words, sentences, medians and names said aloud.

const HAS_LETTER = /[\p{L}\p{N}]/u;

/** The words a line says: the beat brackets taken out, lone punctuation (a dash, an ellipsis) left out. */
export function spokenWords(text: string): string[] {
  return text.replace(/[[\]]/g, '').split(/\s+/).filter((word) => HAS_LETTER.test(word));
}

/** The word count of each sentence of a line (a sentence ends at ., !, ? or …; an unfinished one counts too). */
export function sentenceLengths(text: string): number[] {
  return text.split(/[.!?…]+/).map((sentence) => spokenWords(sentence).length).filter((count) => count > 0);
}

/** The median of the values (0 for none). */
export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** The share (0 to 1) of the values up to `most` (0 for none). */
export function share(values: readonly number[], most: number): number {
  return values.length === 0 ? 0 : values.filter((value) => value <= most).length / values.length;
}

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Whether the text says the name as a whole word (case and accents ignored). */
export function mentions(text: string, name: string): boolean {
  const escaped = plain(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'u').test(plain(text));
}
