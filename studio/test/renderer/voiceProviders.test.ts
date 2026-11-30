import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAST_VOICE_PROVIDERS } from '../../src/shared/cast.ts';
import { unavailableVoice } from '../../src/renderer/cast/voiceProviders.ts';

test('only Gemini without a key is unavailable; the local voices and the other services never are', () => {
  assert.deepEqual(CAST_VOICE_PROVIDERS.map((provider) => unavailableVoice(provider, false)), CAST_VOICE_PROVIDERS.map((provider) => provider === 'gemini'));
  assert.ok(CAST_VOICE_PROVIDERS.every((provider) => !unavailableVoice(provider, true)));
});
