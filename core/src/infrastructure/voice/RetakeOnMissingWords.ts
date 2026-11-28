import type { VoiceProvider, VoiceRequest } from '../../application/ports/VoiceProvider.ts';
import type { Audio } from '../../domain/speech/Audio.ts';
import { speechCoverage, type Coverage } from '../../domain/speech/SpeechCoverage.ts';
import type { Listener } from '../alignment/WhisperAligner.ts';

/** A voice that can say the same line in other takes (another seed): take 0 is what `generate` gives. */
export interface Takes {
  take(request: VoiceRequest, take: number): Promise<Audio>;
}

type Judged = Readonly<{ audio: Audio; coverage: Coverage }>;

const TAKES = 3;
const nothingToWarn = () => undefined;
const fewerMissing = (one: Judged, other: Judged) => (other.coverage.missing.length < one.coverage.missing.length ? other : one);

/**
 * Listens to each take (Whisper) and makes the line again, with another take, when words are missing (the rest of the
 * line swallowed, the end dropped); after 3 takes it keeps the most complete one and warns.
 */
export class RetakeOnMissingWords implements VoiceProvider {
  readonly #voice: Takes;
  readonly #listener: Listener;
  readonly #onWarning: (message: string) => void;

  constructor(voice: Takes, listener: Listener, onWarning: (message: string) => void = nothingToWarn) {
    this.#voice = voice;
    this.#listener = listener;
    this.#onWarning = onWarning;
  }

  async generate(request: VoiceRequest): Promise<Audio> {
    let best = await this.#judged(request, 0);
    for (let take = 1; take < TAKES && !best.coverage.complete; take++) best = fewerMissing(best, await this.#judged(request, take));
    if (!best.coverage.complete) this.#onWarning(warningOf(request, best.coverage));
    return best.audio;
  }

  async #judged(request: VoiceRequest, take: number): Promise<Judged> {
    const audio = await this.#voice.take(request, take);
    return { audio, coverage: await this.#coverage(audio, request) };
  }

  // Without Whisper (not downloaded, offline) nothing is judged: the take counts as complete.
  async #coverage(audio: Audio, request: VoiceRequest): Promise<Coverage> {
    try {
      const words = await this.#listener.listen(audio, request.language);
      return speechCoverage(request.text, words.map(({ text }) => text).join(' '));
    } catch {
      return { complete: true, missing: [] };
    }
  }
}

function warningOf(request: VoiceRequest, coverage: Coverage): string {
  return `fala ${request.lineId}: a voz pode ter pulado palavras mesmo depois de ${TAKES} tentativas (faltou: "${coverage.missing.join(' ')}"); ouça e, se preciso, reescreva a fala`;
}
