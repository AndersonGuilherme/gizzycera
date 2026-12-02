import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standInNowOf, voiceSourceOf, type VoiceSourceParts } from '../../../../src/main/services/media/voiceSource.ts';

const parts = (keys: Readonly<Record<string, string>>, voiceAi = true, needsKey = true): VoiceSourceParts =>
  ({ keyOf: async (service) => keys[service], needsKey, voiceAi: async () => voiceAi });

test('a paid voice with its key runs; without it the free local voice stands in, and why', async () => {
  assert.deepEqual(await voiceSourceOf(parts({ gemini: 'k' }), 'gemini'), { key: 'k', freeVoice: null });
  assert.deepEqual(await voiceSourceOf(parts({}), 'gemini'), { freeVoice: 'no-key' });
  assert.deepEqual(await voiceSourceOf(parts({ gemini: 'k' }, false), 'gemini'), { freeVoice: 'ai-off' }, 'the AI for voices off: never billed');
});

test('the local voice and a recording need nothing; rehearsal needs no key', async () => {
  assert.deepEqual(await voiceSourceOf(parts({}, false), 'qwen'), { freeVoice: null });
  assert.deepEqual(await voiceSourceOf(parts({}), 'recording'), { freeVoice: null });
  assert.deepEqual(await voiceSourceOf(parts({}, true, false), 'fish'), { key: undefined, freeVoice: null });
});

test('the stand-in right now: the paid voices without a key, or all of them with the AI for voices off', async () => {
  const some = await standInNowOf(parts({ gemini: 'k' }))();
  assert.deepEqual(['gemini', 'elevenlabs', 'fish', 'qwen'].map(some), [false, true, true, false]);
  const off = await standInNowOf(parts({ gemini: 'k' }, false))();
  assert.deepEqual(['gemini', 'elevenlabs', 'fish', 'qwen'].map(off), [true, true, true, false]);
});
