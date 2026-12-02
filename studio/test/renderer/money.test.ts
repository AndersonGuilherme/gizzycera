import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPaidVoice } from '../../src/renderer/media/money.ts';

test('ElevenLabs, Fish and Gemini are paid voices (asked before they are called); the local voice and a recording are not', () => {
  assert.deepEqual(['elevenlabs', 'fish', 'gemini', 'qwen', 'recording'].map(isPaidVoice), [true, true, true, false, false]);
});

test('"Gerar vozes" asks first only when the paid voice really speaks: not while the free local voice stands in', async () => {
  const { asksFirst } = await import('../../src/renderer/media/money.ts');
  assert.equal(asksFirst({ provider: 'gemini', freeVoice: null }), true);
  assert.equal(asksFirst({ provider: 'gemini', freeVoice: 'no-key' }), false);
  assert.equal(asksFirst({ provider: 'fish', freeVoice: 'ai-off' }), false);
  assert.equal(asksFirst({ provider: 'qwen', freeVoice: null }), false);
});
