// Kokoro reads phonemes, not text: the espeak-ng phonemes of each clause, written as misaki (Kokoro's own G2P) writes
// them for the espeak languages: affricates and diphthongs as one symbol (misaki/espeak.py, EspeakG2P.e2m).
/** One clause of the line in espeak phonemes (units separated by `_`, words by spaces) and the punctuation after it. */
export type Clause = Readonly<{ ipa: string; punctuation: string }>;

const SYMBOLS: Readonly<Record<string, string>> = {
  aɪ: 'I', aʊ: 'W', eɪ: 'A', oʊ: 'O', ɔɪ: 'Y', əʊ: 'Q', tʃ: 'ʧ', dʒ: 'ʤ', ts: 'ʦ', dz: 'ʣ',
  // The core's pt-br espeak prints its mnemonics for the unstressed final a and e: in IPA they are ɐ and ɪ.
  'æ': 'ɐ', 'y': 'ɪ',
};

// A unit keeps its stress mark in front ("ˈeɪ" → "ˈA").
function symbolOf(unit: string): string {
  const stress = /^[ˈˌ]*/u.exec(unit)?.[0] ?? '';
  const sound = unit.slice(stress.length);
  return stress + (SYMBOLS[sound] ?? sound);
}

const wordOf = (word: string) => word.split('_').filter(Boolean).map(symbolOf).join('');
const punctuationOf = (marks: string) => (marks.startsWith('...') || marks.startsWith('…') ? '…' : marks.slice(0, 1));

function clauseOf({ ipa, punctuation }: Clause): string {
  const words = ipa.split(/\s+/).filter(Boolean).map(wordOf);
  return words.join(' ') + punctuationOf(punctuation);
}

/** The phoneme string Kokoro is given for the clauses of a line. */
export function kokoroPhonemes(clauses: readonly Clause[]): string {
  return clauses.map(clauseOf).filter(Boolean).join(' ');
}
