import type { QwenModelConfig } from './modelConfig.ts';

type Config = Readonly<{ talker: Pick<QwenModelConfig['talker'], 'vocab_size' | 'codec_eos_token_id'>; code_predictor: Pick<QwenModelConfig['code_predictor'], 'vocab_size'> }>;
/** `used`: the group 0 codes generated so far; `step`: the frame being generated. */
export type FirstCodeContext = Readonly<{ config: Config; used: readonly number[]; penalty: number; step: number }>;

// The official min_new_tokens: the end of speech cannot come in the first 2 frames.
const FRAMES_BEFORE_END = 2;

/**
 * The group 0 scores of the talker, as the official generate() prepares them: the repetition penalty once per code
 * already used (Hugging Face's RepetitionPenaltyLogitsProcessor), only audio codes or the end of speech, no early end.
 */
export function firstCodeScores(logits: Float32Array, { config, used, penalty, step }: FirstCodeContext): Float32Array {
  const { talker, code_predictor: predictor } = config;
  const scores = logits.slice(logits.length - talker.vocab_size);
  for (const code of new Set(used)) scores[code] = scores[code] > 0 ? scores[code] / penalty : scores[code] * penalty;
  const end = scores[talker.codec_eos_token_id];
  scores.fill(-Infinity, predictor.vocab_size);
  scores[talker.codec_eos_token_id] = step < FRAMES_BEFORE_END ? -Infinity : end;
  return scores;
}
