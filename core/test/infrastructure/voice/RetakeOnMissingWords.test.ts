import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../../../src/domain/speech/Audio.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { RetakeOnMissingWords } from '../../../src/infrastructure/voice/RetakeOnMissingWords.ts';

const LINE = 'Psiu! O meu espirro é tão forte que derruba tudo.';
const request = { lineId: '02', text: LINE, voice: 'vivian', language: Language.PORTUGUESE };
// Take n is n+1 samples long, so the listener knows which take it hears.
const takes = (log: number[]) => ({ take: async (_request: unknown, take: number) => (log.push(take), Audio.of(new Float32Array(take + 1), 24000)) });
const listenerOf = (heard: readonly string[]) => ({
  listen: async (audio: Audio) => heard[audio.samples().length - 1].split(' ').map((text) => ({ text, start: 0, end: 0 })),
});

test('a complete first take is kept: one take, no warning', async () => {
  const log: number[] = [];
  const warnings: string[] = [];
  const voice = new RetakeOnMissingWords(takes(log), listenerOf([LINE]), (message) => warnings.push(message));
  const audio = await voice.generate(request);
  assert.equal(audio.samples().length, 1);
  assert.deepEqual(log, [0]);
  assert.deepEqual(warnings, []);
});

test('a take that swallowed the rest of the line is made again with another take, and the complete one is used', async () => {
  const log: number[] = [];
  const voice = new RetakeOnMissingWords(takes(log), listenerOf(['Psiu!', LINE]), () => undefined);
  const audio = await voice.generate(request);
  assert.deepEqual(log, [0, 1]);
  assert.equal(audio.samples().length, 2);
});

test('after 3 incomplete takes: the one that missed the fewest words, and a readable warning naming the line', async () => {
  const log: number[] = [];
  const warnings: string[] = [];
  const heard = ['Psiu!', 'Psiu! O meu espirro é tão', 'Psiu! O meu'];
  const voice = new RetakeOnMissingWords(takes(log), listenerOf(heard), (message) => warnings.push(message));
  const audio = await voice.generate(request);
  assert.deepEqual(log, [0, 1, 2]);
  assert.equal(audio.samples().length, 2);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /fala 02.*forte que derruba tudo/);
});

test('when Whisper cannot listen, the first take is kept without retakes (the aligner already warns)', async () => {
  const log: number[] = [];
  const failing = { listen: async () => { throw new Error('sem modelo'); } };
  const voice = new RetakeOnMissingWords(takes(log), failing, () => assert.fail('no warning'));
  await voice.generate(request);
  assert.deepEqual(log, [0]);
});
