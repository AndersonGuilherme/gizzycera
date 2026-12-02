import { median, sentenceLengths, share, spokenWords } from '../../../domain/craft/textMeasures.ts';
import { linePauseOf } from '../../../domain/timeline/LinePause.ts';
import { byBody, finding, verdict, type CraftContext, type CraftFinding } from './craftContext.ts';

// The measured targets (docs/research/2026-12-01-bluey-e-geracao-de-video.md, annex): a kids sentence of ~4 words and
// most sentences up to 4; a line of 3 to 10 words for the general audience; a kid line over 12 words needs a reason.
const KIDS_MEDIAN = 5;
const KIDS_SHORT = 4;
const KIDS_SHORT_SHARE = 0.5;
const GENERAL_MEDIAN = 10;
const KID_LINE_WORDS = 12;
const MAX_LINE_PAUSE = 0.3;

const percent = (value: number) => `${Math.round(value * 100)}%`;

function kidsSentences(context: CraftContext): CraftFinding {
  const lengths = context.spoken.flatMap((line) => sentenceLengths(line.text()));
  const [middle, short] = [median(lengths), share(lengths, KIDS_SHORT)];
  const passed = middle <= KIDS_MEDIAN && short >= KIDS_SHORT_SHARE;
  const message = `frase mediana de ${middle} palavras; ${percent(short)} com até 4 (alvo: ~4 e pelo menos 50%)`;
  return verdict('sentence-length', passed, message);
}

/** Words per sentence (kids) or per line (general): the median against the target. */
export function sentenceLengthCheck(context: CraftContext): CraftFinding {
  if (context.kind === 'kids') return kidsSentences(context);
  const middle = median(context.spoken.map((line) => spokenWords(line.text()).length));
  return verdict('sentence-length', middle <= GENERAL_MEDIAN, `fala mediana de ${middle} palavras (alvo: 3 a 10)`);
}

/** Kids only: the lines of a character with more than 12 words (each needs a reason, like a game rule said at once). */
export function longLinesCheck(context: CraftContext): CraftFinding | undefined {
  if (context.kind !== 'kids') return undefined;
  const long = context.spoken.filter((line) => byBody(context.project, line) && spokenWords(line.text()).length > KID_LINE_WORDS);
  return finding('long-lines', long.map((line) => line.id()), `${long.length} fala(s) de criança com mais de 12 palavras (só com justificativa)`);
}

/** Ellipses for effect make the synthetic voice hesitate and the video drag. */
export function ellipsisCheck(context: CraftContext): CraftFinding {
  const lines = context.spoken.filter((line) => /\.\.\.|…/.test(line.text())).map((line) => line.id());
  return finding('ellipsis', lines, `${lines.length} fala(s) com reticências de efeito (troque por ponto, "!" ou falas curtas)`);
}

/** The pause between lines: the project's own, else its audience's; more than 0.3 s drags the quick exchanges. */
export function linePauseCheck(context: CraftContext): CraftFinding {
  const { project } = context;
  const pause = linePauseOf(project.voice().linePause, project.audience());
  return verdict('line-pause', pause <= MAX_LINE_PAUSE, `pausa entre falas de ${String(pause).replace(".", ",")} s (alvo: 0,2 a 0,25 s)`);
}
