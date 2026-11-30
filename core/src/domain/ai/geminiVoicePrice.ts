import { CostEstimate } from './CostEstimate.ts';
import { estimatedTokens, ModelPrice } from './ModelPrice.ts';

/** Gemini bills the generated audio at 25 tokens per second. */
export const GEMINI_AUDIO_TOKENS_PER_SECOND = 25;
/** Slower than real pt-BR speech, so the estimate is an upper bound. */
export const ESTIMATED_CHARACTERS_PER_SECOND = 12;
const LEAD_IN_AND_TAIL_SECONDS = 1;

/** What one line sends: the prompt (style plus text) and the text that will be spoken. */
export type GeminiBilled = Readonly<{ prompt: string; spoken: string }>;

/** The expected tokens of one line: the text prompt in, the generated audio out. */
export function geminiVoiceTokens(billed: GeminiBilled): Readonly<{ input: number; output: number }> {
  const seconds = LEAD_IN_AND_TAIL_SECONDS + [...billed.spoken].length / ESTIMATED_CHARACTERS_PER_SECOND;
  return { input: estimatedTokens(billed.prompt), output: Math.ceil(seconds * GEMINI_AUDIO_TOKENS_PER_SECOND) };
}

// Standard (paid) tier, US$ per million tokens, checked on 2026-11-30 at ai.google.dev/gemini-api/docs/pricing.
// gemini-3.8-flash-tts is US$ 0.50 in / 9.00 out through 2026-12-31 and US$ 1.00 / 18.00 from 2027-01-01;
// the later list price is kept as the upper bound. A model missing here has an unknown cost.
export const GEMINI_VOICE_PRICES: Readonly<Record<string, ModelPrice>> = {
  'gemini-3.8-flash-tts': ModelPrice.perMillion(1, 18),
};

/** What one line costs with the model; unknown off the price table. */
export function geminiVoiceCost(model: string, billed: GeminiBilled): CostEstimate {
  if (!Object.hasOwn(GEMINI_VOICE_PRICES, model)) return CostEstimate.UNKNOWN;
  const { input, output } = geminiVoiceTokens(billed);
  return GEMINI_VOICE_PRICES[model].costOf(input, output);
}
