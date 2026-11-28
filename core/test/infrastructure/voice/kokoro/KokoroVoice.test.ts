import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Language } from '../../../../src/domain/values/Language.ts';
import { KokoroVoice } from '../../../../src/infrastructure/voice/kokoro/KokoroVoice.ts';
import { KOKORO_MOST_TOKENS } from '../../../../src/infrastructure/voice/kokoro/KokoroTts.ts';
import { KOKORO_FILES, KOKORO_HASHES } from '../../../../src/infrastructure/voice/kokoro/kokoroModel.ts';

const request = { lineId: '07', text: 'Zero? Custou R$ 3.', voice: 'pf_dora', language: Language.PORTUGUESE };

// Each phoneme symbol is one token (its code point); speak returns one sample per token.
function fakeKokoro() {
  const calls: Array<{ tokens: number; voice: string }> = [];
  const speeds: number[] = [];
  const tts = {
    tokens: (phonemes: string) => [...phonemes].map((symbol) => symbol.codePointAt(0)!),
    speak: async (tokens: readonly number[], voice: string, speed: number) => (calls.push({ tokens: tokens.length, voice }), speeds.push(speed), new Float32Array(tokens.length)),
  };
  return { tts, calls, speeds };
}

test('the line is said in pt-BR words (digits spelled out) as espeak phonemes, one call for a short line', async () => {
  const { tts, calls } = fakeKokoro();
  const texts: string[] = [];
  const phonemize = async (text: string) => (texts.push(text), [{ ipa: 'z_ˈe_ɾ_ʊ', punctuation: '?' }]);
  const audio = await new KokoroVoice(async () => tts, phonemize).generate(request);
  assert.deepEqual(texts, ['Zero? Custou três reais.']);
  assert.deepEqual(calls, [{ tokens: 7, voice: 'pf_dora' }]);
  assert.equal(audio.rate(), 24000);
});

test('a line longer than Kokoro reads at once is said in parts, cut between clauses', async () => {
  const { tts, calls } = fakeKokoro();
  const clause = { ipa: 'a'.repeat(300), punctuation: ',' };
  await new KokoroVoice(async () => tts, async () => [clause, clause, clause]).generate(request);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(({ tokens }) => tokens <= KOKORO_MOST_TOKENS));
});

test('only pt-BR and only the Brazilian voices: readable errors', async () => {
  const { tts } = fakeKokoro();
  const voice = new KokoroVoice(async () => tts, async () => []);
  await assert.rejects(voice.generate({ ...request, language: Language.ENGLISH }), /kokoro só fala pt-BR.*use a voz qwen/);
  await assert.rejects(voice.generate({ ...request, voice: 'vivian' }), /"vivian" não existe no Kokoro \(use pf_dora, pm_alex, pm_santa\)/);
});

test('each sentence is said on its own, with a short silence between; the speed is 0.9 times the line pace', async () => {
  const { tts, calls, speeds } = fakeKokoro();
  const clauses = [{ ipa: 'z_ˈe_ɾ_ʊ', punctuation: '?' }, { ipa: 'm_a_s', punctuation: ',' }, { ipa: 'n_ˈɐ̃ʊ̃', punctuation: '.' }];
  const audio = await new KokoroVoice(async () => tts, async () => clauses).generate({ ...request, pace: 1.1 });
  assert.equal(calls.length, 2, '"Zero?" and "Mas, não." are two parts');
  assert.deepEqual(speeds.map((speed) => Math.round(speed * 1000) / 1000), [0.99, 0.99]);
  const said = calls.reduce((sum, { tokens }) => sum + tokens, 0);
  assert.equal(audio.samples().length, said + 0.15 * 24000);
});

test('one clause longer than Kokoro reads at once is cut between its words, never dropped', async () => {
  const { tts, calls } = fakeKokoro();
  // 200 words of 4 symbols: 999 tokens with the spaces, in one clause with no comma
  const clause = { ipa: Array.from({ length: 200 }, () => 'p_a_t_u').join(' '), punctuation: '.' };
  await new KokoroVoice(async () => tts, async () => [clause]).generate(request);
  assert.ok(calls.length >= 2);
  assert.ok(calls.every(({ tokens }) => tokens <= KOKORO_MOST_TOKENS));
  assert.equal(calls.reduce((sum, { tokens }) => sum + tokens, 0), 200 * 4 + 200 + 1, 'every word (each with its space) and the final mark are said');
});

test('every Kokoro file has its full sha256 written in the code', () => {
  assert.deepEqual(Object.keys(KOKORO_HASHES).sort(), [...KOKORO_FILES].sort());
  assert.ok(Object.values(KOKORO_HASHES).every((hash) => /^[0-9a-f]{64}$/.test(hash)));
});
