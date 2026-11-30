import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GEMINI_VOICE_PRICES, geminiVoiceCost, geminiVoiceTokens } from '../../../src/domain/ai/geminiVoicePrice.ts';
import { GEMINI_VOICES, isGeminiVoice } from '../../../src/infrastructure/voice/external/geminiVoices.ts';

test('the audio tokens assume 12 characters per second plus 1 s, at 25 tokens per second; the prompt at 4 characters per token', () => {
  assert.deepEqual(geminiVoiceTokens({ prompt: 'a'.repeat(40), spoken: 'Oi. Tudo bem, Ana?' }), { input: 10, output: 63 });
  assert.deepEqual(geminiVoiceTokens({ prompt: '', spoken: '' }), { input: 0, output: 25 });
});

test('a model off the price table has an unknown cost; a listed one costs its tokens at its price', () => {
  assert.equal(geminiVoiceCost('gemini-0-tts', { prompt: 'x', spoken: 'x' }).isKnown(), false);
  for (const [model, price] of Object.entries(GEMINI_VOICE_PRICES)) {
    const billed = { prompt: 'Com alegria. Oi!', spoken: 'Oi!' };
    const { input, output } = geminiVoiceTokens(billed);
    assert.equal(geminiVoiceCost(model, billed).dollars(), price.costOf(input, output).dollars());
  }
});

test('the Gemini voices are a static table; names are matched exactly', () => {
  assert.ok(GEMINI_VOICES.includes('Puck') && GEMINI_VOICES.includes('Leda'));
  assert.equal(isGeminiVoice('Puck'), true);
  assert.equal(isGeminiVoice('vivian'), false);
  assert.equal(isGeminiVoice('puck'), false);
});
