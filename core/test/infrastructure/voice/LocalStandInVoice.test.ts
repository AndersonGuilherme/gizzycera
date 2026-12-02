import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VoiceRequest } from '../../../src/application/ports/VoiceProvider.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { LocalStandInVoice, standInVoiceOf } from '../../../src/infrastructure/voice/LocalStandInVoice.ts';
import { CLEAREST_QWEN } from '../../../src/infrastructure/voice/qwen/qwenModels.ts';
import { FakeVoice } from '../../doubles/FakeVoice.ts';

const request = (voice: string): VoiceRequest => ({ lineId: '1', text: 'Oi.', voice, language: Language.PORTUGUESE, style: 'animada' });

test('a paid voice name becomes one of the clearest local voices, always the same one; a local voice stays', () => {
  for (const name of ['Puck', 'Kore', 'Achird', 'pNInz6obpgDQGcFmaJgB']) {
    assert.ok((CLEAREST_QWEN as readonly string[]).includes(standInVoiceOf(name)), name);
    assert.equal(standInVoiceOf(name), standInVoiceOf(name));
  }
  assert.equal(standInVoiceOf('ryan'), 'ryan');
  assert.equal(standInVoiceOf('Vivian'), 'vivian');
});

test('the stand-in speaks with the local voice, under the mapped name, and costs nothing', async () => {
  const local = new FakeVoice();
  const voice = new LocalStandInVoice(local);
  await voice.generate(request('Puck'));
  assert.equal(local.calls, 1);
  assert.equal(local.requests[0].voice, standInVoiceOf('Puck'));
  assert.equal(local.requests[0].style, 'animada');
  assert.equal('estimate' in voice, false, 'no estimate: free');
});

test('its fingerprint names the stand-in, so a line made by it is made again by the real voice later', async () => {
  const voice = new LocalStandInVoice(new FakeVoice());
  const fingerprint = await voice.fingerprint(request('Puck'));
  assert.match(fingerprint, /^local stand-in /);
  assert.ok(fingerprint.endsWith(standInVoiceOf('Puck')));
});
