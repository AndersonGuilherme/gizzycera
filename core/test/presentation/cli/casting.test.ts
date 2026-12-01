import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castVoices, checkCharacter, rigCatalog, voiceSamplerWith } from '../../../src/presentation/cli/composition/casting.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { GEMINI_VOICES } from '../../../src/infrastructure/voice/external/geminiVoices.ts';
import { fromWav } from '../../../src/infrastructure/voice/wav.ts';
import { FakeVoice } from '../../doubles/FakeVoice.ts';

test('the rig catalog: gizzy, lia-style, quadruped, bird, swimmer, insect and the Gizzycera kids with every parameter definition', () => {
  const rigs = rigCatalog();
  assert.deepEqual(rigs.map(({ id }) => id), ['gizzy', 'lia-style', 'quadruped', 'bird', 'swimmer', 'insect', 'andy', 'stella', 'nini']);
  const gizzy = rigs[0]!;
  assert.deepEqual(rigs.filter(({ hands }) => hands).map(({ id }) => id), ['gizzy', 'lia-style', 'andy', 'stella', 'nini'], 'only these hold things: the animals play the poses with paws, wings and fins');
  assert.equal(gizzy.parameters.species!.type, 'option');
  assert.ok(gizzy.parameters.outfit!.options!.includes('hoodie'));
  assert.deepEqual([gizzy.parameters.eyeScale!.min, gizzy.parameters.eyeScale!.max], [0.8, 1.4]);
});

test('a character is checked against the real rigs (a "roxo" skin color on lia-style, an unknown outfit on gizzy)', () => {
  const base = { id: 'ana', name: 'Ana', voice: { id: 'vivian' }, defaultExpression: 'neutral' };
  assert.deepEqual(checkCharacter({ ...base, rig: 'gizzy', parameters: { outfit: 'hoodie', species: 'robot' } }), []);
  const [outfit] = checkCharacter({ ...base, rig: 'gizzy', parameters: { outfit: 'tuxedo' } });
  assert.equal(outfit!.path, 'parameters.outfit');
  const [skin] = checkCharacter({ ...base, rig: 'lia-style', parameters: { skin: 'roxo' } });
  assert.equal(skin!.path, 'parameters.skin');
});

test('the voices a character can get, and the default style per language', () => {
  const voices = castVoices();
  assert.equal(voices.qwen[0], 'vivian', 'a new character starts with the narrator voice the user picked');
  assert.deepEqual([...voices.qwen].sort(), ['aiden', 'dylan', 'eric', 'ono_anna', 'ryan', 'serena', 'sohee', 'uncle_fu', 'vivian'], 'every Qwen voice, once');
  assert.deepEqual(voices.qwen.slice(-3), ['serena', 'eric', 'dylan'], 'the voices unclear in pt-BR come last');
  assert.deepEqual([...voices.providers], ['qwen', 'kokoro', 'recording', 'elevenlabs', 'fish', 'gemini']);
  assert.deepEqual(voices.gemini, GEMINI_VOICES);
  assert.deepEqual([...voices.kokoro], ['pf_dora', 'pm_alex', 'pm_santa']);
  assert.match(voices.styles['pt-BR'], /português do Brasil/);
});

test('a sample with any voice: a 16-bit mono WAV, with the mouth of each frame', async () => {
  const voice = new FakeVoice();
  const sample = await voiceSamplerWith(voice)({ text: 'Olá!', voice: 'vivian', language: Language.PORTUGUESE });
  const audio = fromWav(sample.wav);
  assert.equal(audio.rate(), 24000);
  assert.ok(Math.abs(audio.duration().value() - sample.seconds) < 0.01);
  assert.equal(sample.envelope.length, sample.visemes.length);
  assert.equal(voice.requests[0]!.lineId, 'sample');
});
