import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AI_CHOICES, aiSwitchPatch } from '../../src/renderer/components/setup/aiChoices.ts';

const PROVIDERS = { text: 'anthropic', image: 'openai', voice: 'qwen' } as const;

test('each task can be turned off alone, keeping its service for later', () => {
  assert.deepEqual(aiSwitchPatch('text', false, PROVIDERS), { aiUse: { text: false } });
  assert.deepEqual(aiSwitchPatch('image', false, PROVIDERS), { aiUse: { image: false } });
  assert.deepEqual(aiSwitchPatch('voice', false, { ...PROVIDERS, voice: 'fish' }), { aiUse: { voice: false } });
  assert.deepEqual(aiSwitchPatch('text', true, PROVIDERS), { aiUse: { text: true } });
});

test('the voice turned on picks Gemini when only the local voice was kept; its options are the paid services, Gemini included', () => {
  assert.deepEqual(aiSwitchPatch('voice', true, PROVIDERS), { aiUse: { voice: true }, providers: { voice: 'gemini' } });
  assert.deepEqual(aiSwitchPatch('voice', true, { ...PROVIDERS, voice: 'elevenlabs' }), { aiUse: { voice: true } });
  assert.deepEqual(AI_CHOICES.find(({ task }) => task === 'voice')!.options, ['elevenlabs', 'fish', 'gemini']);
});
