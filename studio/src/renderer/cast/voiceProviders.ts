import type { CastVoiceProvider } from '../../shared/cast.ts';

/** A voice service the person cannot pick now: Gemini needs its key (a service without one never runs, nothing is billed). */
export const unavailableVoice = (provider: CastVoiceProvider, geminiKey: boolean): boolean => provider === 'gemini' && !geminiKey;
