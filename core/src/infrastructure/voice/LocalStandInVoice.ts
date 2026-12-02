import type { VoiceProvider, VoiceRequest } from '../../application/ports/VoiceProvider.ts';
import type { Audio } from '../../domain/speech/Audio.ts';
import { CLEAREST_QWEN, isQwenVoice } from './qwen/qwenModels.ts';

// A stable number for a name (the same name always picks the same stand-in voice).
const numberOf = (name: string): number => [...name].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) % 1_000_003, 7);

/** The local voice that speaks for a paid voice's name: a local voice name stays, any other picks a clear local voice. */
export function standInVoiceOf(name: string): string {
  const lower = name.toLowerCase();
  if (isQwenVoice(lower)) return lower;
  return CLEAREST_QWEN[numberOf(name) % CLEAREST_QWEN.length];
}

/**
 * The free local voice speaking in place of a paid one (no key, or the AI for voices turned off in the Studio). Its
 * fingerprint names the stand-in, so the line's hash differs from the paid voice's: once the paid voice can run, the
 * line counts as out of date and is made again with it. No estimate: it costs nothing.
 */
export class LocalStandInVoice implements VoiceProvider {
  readonly #local: VoiceProvider;

  constructor(local: VoiceProvider) {
    this.#local = local;
  }

  generate(request: VoiceRequest): Promise<Audio> {
    return this.#local.generate({ ...request, voice: standInVoiceOf(request.voice) });
  }

  async fingerprint(request: VoiceRequest): Promise<string> {
    return `local stand-in ${standInVoiceOf(request.voice)}`;
  }
}
