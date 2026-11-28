// Ordinals and feminine counts in pt-BR words ("21º" → "vigésimo primeiro", "2ª" → "segunda", "2h" → "duas horas").
const UNITS = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono'];
const TENS = ['', 'décimo', 'vigésimo', 'trigésimo', 'quadragésimo', 'quinquagésimo', 'sexagésimo', 'septuagésimo', 'octogésimo', 'nonagésimo'];
const HUNDREDS = ['', 'centésimo', 'ducentésimo', 'trecentésimo', 'quadringentésimo', 'quingentésimo', 'sexcentésimo', 'septingentésimo', 'octingentésimo', 'nongentésimo'];
/** The largest ordinal said in words. */
export const LARGEST_ORDINAL = 999;

const feminine = (words: string): string => words.replace(/o\b/g, 'a');

/** An ordinal from 1 to LARGEST_ORDINAL in words, masculine (º) or feminine (ª). */
export function ordinalInWords(value: number, mark: 'º' | 'ª'): string {
  const parts = [HUNDREDS[Math.floor(value / 100)], TENS[Math.floor(value / 10) % 10], UNITS[value % 10]].filter(Boolean);
  const words = parts.join(' ');
  return mark === 'ª' ? feminine(words) : words;
}

/** A count of something feminine ("uma hora", "vinte e duas horas"): "um" and "dois" at the end turn feminine. */
export const feminineCount = (words: string): string => words.replace(/\bum$/, 'uma').replace(/\bdois$/, 'duas');
