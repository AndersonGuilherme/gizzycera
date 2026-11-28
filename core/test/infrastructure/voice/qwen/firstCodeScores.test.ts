import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstCodeScores } from '../../../../src/infrastructure/voice/qwen/firstCodeScores.ts';

// A talker vocabulary of 8: codes 0–3 are audio, 4–7 control (6 is the end of speech).
const config = { talker: { vocab_size: 8, codec_eos_token_id: 6 }, code_predictor: { vocab_size: 4 } } as never;
const logits = () => Float32Array.from([2, -2, 1, 1, 9, 3, 1, 9]);

test('the repetition penalty hits each code already used ONCE, however many times it was used (as Hugging Face does)', () => {
  const scores = firstCodeScores(logits(), { config, used: [0, 0, 0, 1, 1], penalty: 2, step: 5 });
  assert.equal(scores[0], 1, 'positive: divided once');
  assert.equal(scores[1], -4, 'negative: multiplied once');
  assert.equal(scores[2], 1, 'unused: untouched');
});

test('only audio codes or the end of speech can come out, and never the end in the first 2 frames', () => {
  const late = firstCodeScores(logits(), { config, used: [], penalty: 1.05, step: 2 });
  assert.deepEqual([...late.slice(4)], [-Infinity, -Infinity, 1, -Infinity]);
  const early = firstCodeScores(logits(), { config, used: [], penalty: 1.05, step: 1 });
  assert.equal(early[6], -Infinity);
});

test('only the last vocabulary-sized slice of the logits counts (the graph returns every position)', () => {
  const twoPositions = Float32Array.from([...Array(8).fill(0), ...logits()]);
  assert.equal(firstCodeScores(twoPositions, { config, used: [], penalty: 1, step: 3 })[0], 2);
});
