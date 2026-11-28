import { test } from 'node:test';
import assert from 'node:assert/strict';
import { talkerPrefix } from '../../../../src/infrastructure/voice/qwen/talkerPrefix.ts';

// Fake parts: a text embedding is [id, 0], a codec embedding is [0, code]; a row is then [text id, codec code].
const PAD = 151671;
const BOS = 151672;
const EOS = 151673;
const config = {
  talker: { codec_think_id: 2154, codec_nothink_id: 2155, codec_think_bos_id: 2156, codec_think_eos_id: 2157, codec_pad_id: 2148, codec_bos_id: 2149 },
  tts: { tts_pad_token_id: PAD, tts_bos_token_id: BOS, tts_eos_token_id: EOS },
  language_ids: { portuguese: 2071 },
};
// "<|im_start|>assistant\n" = 3 tokens, the text = 10 20 30, then "<|im_end|>\n<|im_start|>assistant\n" = 5 tokens.
const tokenizer = { encode: (text: string) => (text.includes('user') ? [7, 8] : [1, 2, 3, 10, 20, 30, 4, 5, 1, 2, 3]) };
const embeddings = {
  text: (id: number) => Float32Array.from([id, 0]),
  codec: (code: number) => Float32Array.from([0, code]),
  supportsInstruct: () => true,
};
const parts = { tokenizer, embeddings, config } as never;
const rowsOf = (rows: readonly Float32Array[]) => rows.map((row) => [...row]);
const CONTROL = [[PAD, 2154], [PAD, 2156], [PAD, 2071], [PAD, 2157], [PAD, 3065], [BOS, 2148]];

test('non-streaming (the official default of the CustomVoice models): the whole text is in the prefix, then only pads trail', () => {
  const prefix = talkerPrefix(parts, { text: 'x', speaker: 3065, language: 'portuguese' });
  assert.deepEqual(rowsOf(prefix.rows), [[1, 0], [2, 0], [3, 0], ...CONTROL, [10, 2148], [20, 2148], [30, 2148], [EOS, 2148], [PAD, 2149]]);
  assert.deepEqual(rowsOf(prefix.trailing), []);
  assert.deepEqual([...prefix.pad], [PAD, 0]);
  assert.equal(prefix.textTokens, 3);
});

test('streaming (as the motor did): the first text token goes with codec bos, the rest trails one per frame, then eos', () => {
  const prefix = talkerPrefix(parts, { text: 'x', speaker: 3065, language: 'portuguese', streaming: true });
  assert.deepEqual(rowsOf(prefix.rows), [[1, 0], [2, 0], [3, 0], ...CONTROL, [10, 2149]]);
  assert.deepEqual(rowsOf(prefix.trailing), [[20, 0], [30, 0], [EOS, 0]]);
  assert.equal(prefix.textTokens, 3);
});

test('a style instruction is a user turn before everything (text only)', () => {
  const prefix = talkerPrefix(parts, { text: 'x', speaker: 3065, language: 'portuguese', instruct: 'Fale animado' });
  assert.deepEqual(rowsOf(prefix.rows.slice(0, 3)), [[7, 0], [8, 0], [1, 0]]);
});
