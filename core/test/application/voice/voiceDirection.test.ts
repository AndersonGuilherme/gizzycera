import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { currentVoice } from '../../../src/application/use-cases/voiceHash.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeVoice } from '../../doubles/FakeVoice.ts';

type Provider = 'qwen' | 'kokoro' | 'gemini';
const fofo = CharacterId.of('fofo');
const character = Character.of(fofo, { name: 'Fofo', rig: 'gizzy', parameters: {}, voice: { id: 'vivian', style: 'Fale com voz doce' }, defaultExpression: 'neutral' });
const lineOf = (direction?: string) => Line.of(fofo, {
  id: '01', chapter: Chapter.of(1), text: 'Psiu! O meu espirro derruba tudo.', pose: 'hands-on-mouth', expression: 'worried', ...(direction === undefined ? {} : { direction }),
});

async function voiceOf(provider: Provider, line: Line) {
  const project = Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, captionStyle: 'words', voice: { provider }, audience: 'kids' },
    { cast: Cast.of([character]), script: Script.of(['A'], Lines.of([line])), warnings: [] },
  );
  return currentVoice(project, line, new FakeVoice());
}

// Measured before the direction existed: a line without one keeps its saved voice.
const BEFORE: Readonly<Record<Provider, string>> = {
  qwen: 'b1e0707e1ed23b46cca3d4a7995a5f8122dcb625', kokoro: 'c4beb25cff838de700d931fb24635f47250de352', gemini: '74ac33b0a8dac872c7824807dfe2b11d804db823',
};

test('a line without a direction keeps the hash it had before the field existed', async () => {
  for (const provider of ['qwen', 'kokoro', 'gemini'] as const) assert.equal((await voiceOf(provider, lineOf())).hash, BEFORE[provider], provider);
});

test('the direction re-voices through the Qwen and Gemini style; voices that ignore it keep their hash', async () => {
  for (const provider of ['qwen', 'gemini'] as const) {
    const directed = await voiceOf(provider, lineOf('gritando, bem alto'));
    assert.notEqual(directed.hash, BEFORE[provider], provider);
    assert.notEqual(directed.hash, (await voiceOf(provider, lineOf('sussurrando'))).hash, provider);
  }
  assert.equal((await voiceOf('kokoro', lineOf('gritando, bem alto'))).hash, BEFORE.kokoro, 'kokoro does not read the direction');
  const qwen = await voiceOf('qwen', lineOf('gritando, bem alto'));
  assert.match(qwen.request.style ?? '', /Nesta fala: gritando, bem alto\./);
  assert.doesNotMatch(qwen.request.style ?? '', /baixinho/);
});
