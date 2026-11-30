import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPaidVoice } from '../../src/renderer/media/money.ts';

test('ElevenLabs, Fish and Gemini are paid voices (asked before they are called); the local voice and a recording are not', () => {
  assert.deepEqual(['elevenlabs', 'fish', 'gemini', 'qwen', 'recording'].map(isPaidVoice), [true, true, true, false, false]);
});
