// Whole numbers in pt-BR words, as a voice should say them ("4521" → "quatro mil quinhentos e vinte e um").
const UNITS = ('zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete ' +
  'dezoito dezenove').split(' ');
const TENS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const HUNDREDS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
const SCALES = [
  { size: 1_000_000_000, one: 'um bilhão', many: 'bilhões' },
  { size: 1_000_000, one: 'um milhão', many: 'milhões' },
  { size: 1000, one: 'mil', many: 'mil' },
];
/** The largest number said in words; longer ones are said digit by digit. */
export const LARGEST_IN_WORDS = 999_999_999_999;

type Group = Readonly<{ value: number; words: string }>;

function belowHundred(value: number): string {
  if (value < 20) return UNITS[value];
  const unit = value % 10;
  return unit ? `${TENS[Math.floor(value / 10)]} e ${UNITS[unit]}` : TENS[value / 10];
}

function belowThousand(value: number): string {
  if (value === 100) return 'cem';
  if (value < 100) return belowHundred(value);
  const rest = value % 100;
  return rest ? `${HUNDREDS[Math.floor(value / 100)]} e ${belowHundred(rest)}` : HUNDREDS[value / 100];
}

// Each scale (billions, millions, thousands) with its count, then what is left under a thousand; empty ones dropped.
function groupsOf(value: number): Group[] {
  const scaled = SCALES.map(({ size, one, many }) => {
    const count = Math.floor(value / size) % 1000;
    return { value: count * size, words: count === 1 ? one : `${belowThousand(count)} ${many}` };
  });
  const rest = value % 1000;
  return [...scaled, { value: rest, words: rest ? belowThousand(rest) : '' }].filter((group) => group.value > 0);
}

// "mil e um", "mil e duzentos", but "mil duzentos e cinquenta": "e" before a last group under 100 or of round hundreds.
function joined(groups: readonly Group[]): string {
  const last = groups[groups.length - 1];
  const lastValue = last.value % 1000 === 0 ? last.value / 1000 ** Math.floor(Math.log10(last.value) / 3) : last.value;
  const glue = groups.length > 1 && (lastValue < 100 || lastValue % 100 === 0) ? ' e ' : ' ';
  const head = groups.slice(0, -1).map(({ words }) => words).join(' ');
  return head ? `${head}${glue}${last.words}` : last.words;
}

/** A whole number from 0 to LARGEST_IN_WORDS in pt-BR words. */
export function numberInWords(value: number): string {
  if (value === 0) return UNITS[0];
  return joined(groupsOf(value));
}
