// What the local voice reads: the script text with digits, money and web addresses written as they are said. The
// Qwen voices read "4521" or "R$ 39,90" badly in pt-BR (measured: 5–8 of 12 words wrong) and garble "site.com".
import type { Language } from '../values/Language.ts';
import { LARGEST_IN_WORDS, numberInWords } from './PortugueseNumbers.ts';
import { feminineCount, LARGEST_ORDINAL, ordinalInWords } from './PortugueseOrdinals.ts';

export { numberInWords } from './PortugueseNumbers.ts';

type Rewrite = Readonly<{ pattern: RegExp; spoken: (...parts: string[]) => string }>;

const DIGIT_NAMES = 'zero um dois três quatro cinco seis sete oito nove'.split(' ');
const WEB_ENDINGS = 'com|br|org|net|io|dev|app|ai|gov|edu';

const digitsOf = (text: string) => [...text].map((digit) => DIGIT_NAMES[Number(digit)]).join(' ');

// A whole number (dots between thousands allowed) in words; a very long one digit by digit.
function wholeNumber(text: string): string {
  const value = Number(text.replace(/\./g, ''));
  return value > LARGEST_IN_WORDS ? digitsOf(text) : numberInWords(value);
}

// "2,5" → "dois vírgula cinco"; "2,05" → "dois vírgula zero cinco".
const decimalNumber = (whole: string, fraction: string) => `${wholeNumber(whole)} vírgula ${fraction.startsWith('0') ? digitsOf(fraction) : wholeNumber(fraction)}`;

const amountOf = (count: number, one: string, many: string) => `${numberInWords(count)} ${count === 1 ? one : many}`;

function money(whole: string, cents: string | undefined): string {
  const reais = Number(whole.replace(/\./g, ''));
  const centavos = Number(cents ?? 0);
  const parts = [reais || !centavos ? amountOf(reais, 'real', 'reais') : '', centavos ? amountOf(centavos, 'centavo', 'centavos') : ''];
  return parts.filter(Boolean).join(' e ');
}

const NUMBER = String.raw`\d{1,3}(?:\.\d{3})+|\d+`;
// A number stands alone: no letter, digit or decimal mark right before it, no letter or digit right after it ("v2.0",
// "mp3" and "H264" stay as written).
const ALONE_BEFORE = String.raw`(?<![\p{L}\d.,])`;
const ALONE_AFTER = String.raw`(?![\p{L}\d])`;
const standing = (pattern: string) => new RegExp(`${ALONE_BEFORE}(?:${pattern})${ALONE_AFTER}`, 'gu');

function ordinal(digits: string, mark: string): string {
  const value = Number(digits);
  return value >= 1 && value <= LARGEST_ORDINAL ? ordinalInWords(value, mark as 'º' | 'ª') : `${wholeNumber(digits)}${mark}`;
}

// "10h30" → "dez e trinta"; "2h" → "duas horas" (hours are feminine).
const hours = (hour: string, minutes: string | undefined) =>
  (minutes === undefined ? `${feminineCount(numberInWords(Number(hour)))} ${Number(hour) === 1 ? 'hora' : 'horas'}` : `${feminineCount(numberInWords(Number(hour)))} e ${numberInWords(Number(minutes))}`);

// In order: addresses, money, times, ordinals, percentages, decimals, negative numbers, then whole numbers.
const PORTUGUESE: readonly Rewrite[] = [
  { pattern: new RegExp(String.raw`\b(?:[\p{L}\d-]+\.)+(?:${WEB_ENDINGS})\b`, 'gu'), spoken: (address) => address.replace(/\./g, ' ponto ') },
  { pattern: new RegExp(String.raw`R\$\s?(${NUMBER})(?:,(\d{2}))?`, 'g'), spoken: (_all, whole, cents) => money(whole, cents) },
  { pattern: standing(String.raw`([01]?\d|2[0-3])h([0-5]\d)?`), spoken: (_all, hour, minutes) => hours(hour, minutes) },
  { pattern: new RegExp(String.raw`${ALONE_BEFORE}(\d{1,3})([ºª])`, 'gu'), spoken: (_all, digits, mark) => ordinal(digits, mark) },
  { pattern: new RegExp(String.raw`(${NUMBER})(?:,(\d+))?\s?%`, 'g'), spoken: (_all, whole, fraction) => `${fraction ? decimalNumber(whole, fraction) : wholeNumber(whole)} por cento` },
  { pattern: standing(String.raw`(${NUMBER}),(\d+)`), spoken: (_all, whole, fraction) => decimalNumber(whole, fraction) },
  { pattern: new RegExp(String.raw`(?<![\p{L}\d])-(?=\d)`, 'gu'), spoken: () => 'menos ' },
  { pattern: standing(NUMBER), spoken: (whole) => wholeNumber(whole) },
];

/** The text as the voice should read it, in the language of the line (pt-BR only; other languages as written). */
export function spokenForm(text: string, language: Language): string {
  if (language.code() !== 'pt-BR') return text;
  return PORTUGUESE.reduce((result, { pattern, spoken }) => result.replace(pattern, spoken), text);
}
