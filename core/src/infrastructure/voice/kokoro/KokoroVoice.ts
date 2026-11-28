import type { VoiceProvider, VoiceRequest } from '../../../application/ports/VoiceProvider.ts';
import { Audio } from '../../../domain/speech/Audio.ts';
import { spokenForm } from '../../../domain/speech/SpokenForm.ts';
import type { Language } from '../../../domain/values/Language.ts';
import { espeakClauses } from '../../phonetics/EspeakPhonemizer.ts';
import { isKokoroVoice, KOKORO_RATE, KOKORO_VOICES } from './kokoroModel.ts';
import { kokoroPhonemes, type Clause } from './kokoroPhonemes.ts';
import { KOKORO_MOST_TOKENS, type KokoroTts } from './KokoroTts.ts';

type Speaker = Pick<KokoroTts, 'tokens' | 'speak'>;
type Phonemize = (text: string, language: Language) => Promise<readonly Clause[]>;

// Kokoro's own pace is brisk (measured 3.1 words/s; natural pt-BR is 2.4–2.8): 0.9 by default, times the line pace.
export const KOKORO_SPEED = 0.9;
// A sentence end starts a new part, said after a short silence: Kokoro runs sentences together otherwise.
const SENTENCE_END = /[.!?…]/u;
const SENTENCE_GAP_SECONDS = 0.15;

function checked(request: VoiceRequest): void {
  if (request.language.code() !== 'pt-BR') throw new Error(`a voz kokoro só fala pt-BR (fala ${request.lineId}); para ${request.language.code()} use a voz qwen`);
  if (!isKokoroVoice(request.voice)) throw new Error(`a voz "${request.voice}" não existe no Kokoro (use ${KOKORO_VOICES.join(', ')})`);
}

/** Tokens Kokoro says together, and whether a sentence ends with them. */
type Piece = Readonly<{ tokens: number[]; ends: boolean }>;

// A clause too long for one part is cut between its words (a single word longer than a part is cut where it must).
function wordPieces(tts: Speaker, phonemes: string): number[][] {
  const pieces: number[][] = [[]];
  for (const word of phonemes.split(' ').filter(Boolean)) {
    const tokens = tts.tokens(`${word} `).slice(0, KOKORO_MOST_TOKENS);
    pieces.push(...(pieces[pieces.length - 1].length + tokens.length > KOKORO_MOST_TOKENS ? [[]] : []));
    pieces[pieces.length - 1].push(...tokens);
  }
  return pieces;
}

function piecesOf(tts: Speaker, clause: Clause): Piece[] {
  const phonemes = `${kokoroPhonemes([clause])} `;
  const whole = tts.tokens(phonemes);
  const pieces = whole.length <= KOKORO_MOST_TOKENS ? [whole] : wordPieces(tts, phonemes);
  return pieces.map((tokens, index) => ({ tokens, ends: index === pieces.length - 1 && SENTENCE_END.test(clause.punctuation) }));
}

// The clauses in the parts Kokoro says at once: one per sentence, a long one cut between clauses (or between words).
function groupsOf(tts: Speaker, clauses: readonly Clause[]): number[][] {
  const groups: number[][] = [[]];
  let ended = false;
  for (const { tokens, ends } of clauses.flatMap((clause) => piecesOf(tts, clause))) {
    const fits = !ended && groups[groups.length - 1].length + tokens.length <= KOKORO_MOST_TOKENS;
    groups.push(...(fits ? [] : [[]]));
    groups[groups.length - 1].push(...tokens);
    ended = ends;
  }
  return groups.filter((group) => group.length > 0);
}

function joined(parts: readonly Float32Array[]): Float32Array {
  const gap = Math.round(SENTENCE_GAP_SECONDS * KOKORO_RATE);
  const samples = new Float32Array(parts.reduce((total, part) => total + part.length, 0) + gap * Math.max(0, parts.length - 1));
  parts.reduce((offset, part) => (samples.set(part, offset), offset + part.length + gap), 0);
  return samples;
}

/** Local pt-BR voice (Kokoro, CPU): the line in espeak phonemes, said by one of the Brazilian voices. */
export class KokoroVoice implements VoiceProvider {
  readonly #load: () => Promise<Speaker>;
  readonly #phonemize: Phonemize;
  #tts: Promise<Speaker> | undefined;

  /** `load`: opens the model (downloading it in the CLI); `phonemize`: another phonemizer (tests). */
  constructor(load: () => Promise<Speaker>, phonemize: Phonemize = espeakClauses) {
    this.#load = load;
    this.#phonemize = phonemize;
  }

  async generate(request: VoiceRequest): Promise<Audio> {
    checked(request);
    const tts = await this.#loaded();
    const clauses = await this.#phonemize(spokenForm(request.text, request.language), request.language);
    const parts: Float32Array[] = [];
    const speed = KOKORO_SPEED * (request.pace ?? 1);
    for (const tokens of groupsOf(tts, clauses)) parts.push(await tts.speak(tokens, request.voice, speed));
    return Audio.of(joined(parts), KOKORO_RATE);
  }

  // A failed load (no model) is not kept: the next line loads again.
  #loaded(): Promise<Speaker> {
    this.#tts ??= this.#load().catch((error: unknown) => {
      this.#tts = undefined;
      throw error;
    });
    return this.#tts;
  }
}
