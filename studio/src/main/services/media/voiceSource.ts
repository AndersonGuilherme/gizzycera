import { PAID_VOICES, type PaidVoice } from '../../../shared/cast.ts';
import type { FreeVoiceReason } from '../../../shared/voices.ts';
import type { StandInNow } from '../../ports/MediaCore.ts';

/**
 * Where a paid voice's key comes from and whether the AI for voices is on (Settings); `needsKey` false in rehearsal
 * (no key is ever needed there).
 */
export type VoiceSourceParts = Readonly<{
  keyOf: (service: PaidVoice) => Promise<string | undefined>;
  needsKey: boolean;
  voiceAi: () => Promise<boolean>;
}>;

/** What a project voice speaks with now: the paid service with its key, or the free local voice in its place, and why. */
export type VoiceSource = Readonly<{ key?: string; freeVoice: FreeVoiceReason | null }>;

const isPaid = (provider: string): provider is PaidVoice => (PAID_VOICES as readonly string[]).includes(provider);

/**
 * A paid voice runs only with its key and with the AI for voices on; otherwise the free local voice speaks in its
 * place (nothing is billed) and the reason is told on screen. A local voice or a recording needs nothing.
 */
export async function voiceSourceOf(parts: VoiceSourceParts, provider: string): Promise<VoiceSource> {
  if (!isPaid(provider)) return { freeVoice: null };
  if (!(await parts.voiceAi())) return { freeVoice: 'ai-off' };
  const key = await parts.keyOf(provider);
  if (key === undefined && parts.needsKey) return { freeVoice: 'no-key' };
  return { key, freeVoice: null };
}

/** The paid voices the free local voice stands in for right now. */
export function standInNowOf(parts: VoiceSourceParts): StandInNow {
  return async () => {
    const sources = await Promise.all(PAID_VOICES.map((provider) => voiceSourceOf(parts, provider)));
    const replaced = PAID_VOICES.filter((_provider, index) => sources[index].freeVoice !== null);
    return (provider) => (replaced as readonly string[]).includes(provider);
  };
}
