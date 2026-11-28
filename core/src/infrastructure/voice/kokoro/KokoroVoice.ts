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

const SPEED = 1;

function checked(request: VoiceRequest): void {
  if (request.language.code() !== 'pt-BR') throw new Error(`a voz kokoro só fala pt-BR (fala ${request.lineId}); para ${request.language.code()} use a voz qwen`);
  if (!isKokoroVoice(request.voice)) throw new Error(`a voz "${request.voice}" não existe no Kokoro (use ${KOKORO_VOICES.join(', ')})`);
}

// The clauses in groups Kokoro reads at once (a long line is said in parts, cut between clauses).
function groupsOf(tts: Speaker, clauses: readonly Clause[]): number[][] {
  const groups: number[][] = [[]];
  for (const clause of clauses) {
    const tokens = tts.tokens(`${kokoroPhonemes([clause])} `);
    const fits = groups[groups.length - 1].length + tokens.length <= KOKORO_MOST_TOKENS;
    groups.push(...(fits ? [] : [[]]));
    groups[groups.length - 1].push(...tokens.slice(0, KOKORO_MOST_TOKENS));
  }
  return groups.filter((group) => group.length > 0);
}

function joined(parts: readonly Float32Array[]): Float32Array {
  const samples = new Float32Array(parts.reduce((total, part) => total + part.length, 0));
  parts.reduce((offset, part) => (samples.set(part, offset), offset + part.length), 0);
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
    for (const tokens of groupsOf(tts, clauses)) parts.push(await tts.speak(tokens, request.voice, SPEED));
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
