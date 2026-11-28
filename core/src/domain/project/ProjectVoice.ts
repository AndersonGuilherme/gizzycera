// qwen: the local voice; kokoro: the local pt-BR voice (CPU); recording: own recordings; elevenlabs and fish: the
// paid voice services.
export const VOICE_PROVIDERS = ['qwen', 'kokoro', 'recording', 'elevenlabs', 'fish'] as const;
export type VoiceProviderName = (typeof VOICE_PROVIDERS)[number];
export const VOICE_MODELS = ['0.6b', '1.7b'] as const;
/**
 * `pace`: how fast the voice speaks (1 = its own pace; the local Kokoro voice only); `linePause`: seconds of silence
 * after each line (the pauses inside a line follow it); `emotion`: false turns off the per-line style hints of the
 * local Qwen voice (expression, pose and punctuation).
 */
export type ProjectVoice = Readonly<{
  provider: VoiceProviderName;
  model?: (typeof VOICE_MODELS)[number];
  pace?: number;
  linePause?: number;
  emotion?: boolean;
}>;
