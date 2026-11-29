import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { GenerateVoices } from '../../src/application/use-cases/GenerateVoices.ts';
import { Cast } from '../../src/domain/cast/Cast.ts';
import { Character } from '../../src/domain/cast/Character.ts';
import { Project } from '../../src/domain/project/Project.ts';
import { Chapter } from '../../src/domain/script/Chapter.ts';
import { Line } from '../../src/domain/script/Line.ts';
import { Lines } from '../../src/domain/script/Lines.ts';
import { Script } from '../../src/domain/script/Script.ts';
import { CharacterId } from '../../src/domain/values/CharacterId.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { Lexicon } from '../../src/domain/speech/Lexicon.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { FakeAligner } from '../doubles/FakeAligner.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';
import { FakePhonemizer } from '../doubles/FakePhonemizer.ts';
import { FakeVoice } from '../doubles/FakeVoice.ts';
import { Audio } from '../../src/domain/speech/Audio.ts';

type Options = {
  texts?: string[]; style?: string; provider?: 'qwen' | 'kokoro' | 'recording' | 'elevenlabs'; model?: '0.6b' | '1.7b'; pronunciation?: string; lexicon?: Lexicon;
  emotion?: boolean; pace?: number; expression?: 'excited'; pitch?: number;
};

function project({ texts = ['Oi, eu sou a Ana.', 'Hoje vamos aprender juntos.'], style, provider = 'qwen', model, pronunciation, lexicon, emotion = false, pace, expression, pitch }: Options = {}): Project {
  const ana = CharacterId.of('ana');
  const character = Character.of(ana, {
    name: 'Ana', rig: 'test', parameters: {}, voice: { id: 'vivian', style, ...(pitch === undefined ? {} : { pitch }) }, defaultExpression: 'neutral',
  });
  const lines = texts.map((text, i) => Line.of(ana, { id: String(i + 1), chapter: Chapter.of(1), text, pronunciation: i === 0 ? pronunciation : undefined, expression }));
  return Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, captionStyle: 'words', voice: { provider, model, emotion, pace } },
    { cast: Cast.of([character]), script: Script.of(['Abertura'], Lines.of(lines)), warnings: [], lexicon },
  );
}

function build() {
  const voice = new FakeVoice();
  const store = new InMemoryVoiceStore();
  const aligner = new FakeAligner();
  const useCase = new GenerateVoices({ voice, phonemizer: new FakePhonemizer(), store, aligner });
  return { voice, store, aligner, useCase };
}

test('a line with the same hash is not generated again', async () => {
  const { voice, useCase } = build();
  await useCase.run(project());
  await useCase.run(project());
  assert.equal(voice.calls, 2);
});

test('changing the text of one line regenerates only that line', async () => {
  const { voice, useCase } = build();
  await useCase.run(project());
  const report = await useCase.run(project({ texts: ['Oi, eu sou a Ana.', 'Hoje vamos aprender muito.'] }));
  assert.equal(voice.calls, 3);
  assert.deepEqual(report, { generated: ['2'], skipped: ['1'], slow: [] });
});

test('changing style, pronunciation or provider regenerates', async () => {
  const { voice, useCase } = build();
  await useCase.run(project());
  await useCase.run(project({ style: 'excited' }));
  await useCase.run(project({ style: 'excited', pronunciation: 'Oi, eu sou a Âna.' }));
  await useCase.run(project({ style: 'excited', pronunciation: 'Oi, eu sou a Âna.', provider: 'recording' }));
  assert.equal(voice.calls, 2 + 2 + 1 + 2);
});

test('changing the voice model regenerates every line (0.6b and 1.7b sound different)', async () => {
  const { voice, useCase } = build();
  await useCase.run(project({ model: '0.6b' }));
  const report = await useCase.run(project({ model: '1.7b' }));
  assert.deepEqual(report.generated, ['1', '2']);
  await useCase.run(project({ model: '1.7b' }));
  assert.equal(voice.calls, 4);
});

test('a new take of a recording (another fingerprint from the provider) regenerates only that line', async () => {
  const { voice, useCase } = build();
  voice.fingerprints = { '1': 'take-1', '2': 'take-1' };
  await useCase.run(project({ provider: 'recording' }));
  voice.fingerprints = { '1': 'take-2', '2': 'take-1' };
  const report = await useCase.run(project({ provider: 'recording' }));
  assert.deepEqual(report, { generated: ['1'], skipped: ['2'], slow: [] });
});

test('the request uses the pronunciation, voice, style and language', async () => {
  const { voice, useCase } = build();
  await useCase.run(project({ style: 'calma', pronunciation: 'Ói, eu sou a Âna.' }));
  assert.deepEqual(voice.requests[0], { lineId: '1', text: 'Ói, eu sou a Âna.', voice: 'vivian', style: 'calma', language: Language.PORTUGUESE });
});

test('the record has one viseme per frame and X in silence', async () => {
  const { store, useCase } = build();
  await useCase.run(project());
  const record = await store.read('1');
  assert.equal(record.visemes.length, record.envelope.length);
  assert.equal(record.visemes[0], 'X');
  assert.equal(record.visemes.at(-1), 'X');
  assert.match(record.visemes, /^X+M[MA]+A+X+$/);
  assert.equal(record.envelope.length, record.visemes.length);
  assert.equal(record.file, 'voice/1.wav');
  assert.match(record.hash, /^[0-9a-f]{40}$/);
});

test('the saved audio is already trimmed: only 0.04 s of silence is left at the ends', async () => {
  const { store, useCase } = build();
  await useCase.run(project());
  const record = await store.read('1');
  const expected = 0.2 + 0.2 + 0.05 * 'Oi, eu sou a Ana.'.length + 2 * 0.04;
  assert.ok(Math.abs(record.durationSeconds - expected) < 0.002, `duração ${record.durationSeconds}`);
});

test('progress is reported for every line', async () => {
  const { useCase } = build();
  const warnings: unknown[] = [];
  await useCase.run(project(), (progress) => warnings.push(progress));
  await useCase.run(project(), (progress) => warnings.push(progress));
  assert.deepEqual(warnings, [
    { done: 1, total: 2, lineId: '1', generated: true, slow: false },
    { done: 2, total: 2, lineId: '2', generated: true, slow: false },
    { done: 1, total: 2, lineId: '1', generated: false, slow: false },
    { done: 2, total: 2, lineId: '2', generated: false, slow: false },
  ]);
});

test('the record has the time of each word of the script text (not of the pronunciation)', async () => {
  const { store, aligner, useCase } = build();
  await useCase.run(project({ pronunciation: 'Ói, eu sou a Âna.' }));
  const record = await store.read('1');
  assert.deepEqual(aligner.texts, ['Oi, eu sou a Ana.', 'Hoje vamos aprender juntos.']);
  assert.deepEqual(record.words?.map((p) => p.text), ['Oi,', 'eu', 'sou', 'a', 'Ana.']);
  assert.ok(record.words!.at(-1)!.end <= record.durationSeconds + 1e-9);
});

test('a line with [span] beats sends the voice its text without brackets, and the hash follows the spoken text', async () => {
  const { voice, store, useCase } = build();
  await useCase.run(project({ texts: ['O [bug] voltou.'] }));
  assert.equal(voice.requests[0]?.text, 'O bug voltou.');
  const first = await store.read('1');
  await useCase.run(project({ texts: ['O [bug] voltou.'], pronunciation: 'O [bãg] voltou.' }));
  assert.equal(voice.requests[1]?.text, 'O bãg voltou.');
  assert.notEqual((await store.read('1')).hash, first.hash);
});

test('a line whose spoken text did not change keeps its hash: bracket-free lines are not re-recorded by the bracket fix', async () => {
  const { store, voice, useCase } = build();
  await useCase.run(project({ texts: ['Oi, eu sou a Ana.'] }));
  // The hash before the fix: text | pronunciation (the text itself) | voice | style | language | provider. Without a
  // model and a fingerprint (a recording), nothing is added to it.
  const before = createHash('sha1').update(['Oi, eu sou a Ana.', 'Oi, eu sou a Ana.', 'vivian', '', 'pt-BR', 'qwen'].join('|')).digest('hex');
  assert.equal((await store.read('1')).hash, before);
  await useCase.run(project({ texts: ['Oi, eu sou a Ana.'] }));
  assert.equal(voice.calls, 1, 'the same spoken text is skipped');
});

test('the lexicon of the voice service changes what the voice says, not the caption words', async () => {
  const { voice, aligner, useCase } = build();
  await useCase.run(project({ texts: ['Fiz o deploy.'], lexicon: Lexicon.of({ deploy: 'diplói' }) }));
  assert.equal(voice.requests[0]?.text, 'Fiz o diplói.');
  assert.deepEqual(aligner.texts, ['Fiz o deploy.']);
});

test('changing the lexicon regenerates only the lines it affects; without a lexicon the hash is unchanged', async () => {
  const { voice, useCase } = build();
  const texts = ['Fiz o deploy.', 'Hoje vamos aprender juntos.'];
  await useCase.run(project({ texts }));
  await useCase.run(project({ texts, lexicon: Lexicon.EMPTY }));
  assert.equal(voice.calls, 2);
  const report = await useCase.run(project({ texts, lexicon: Lexicon.of({ deploy: 'diplói' }) }));
  assert.deepEqual(report, { generated: ['1'], skipped: ['2'], slow: [] });
});

test('the pause the voice made at a comma is stretched to the project pause share (0.4 × linePause)', async () => {
  const rate = 24000;
  const tone = (seconds: number) => Array.from({ length: seconds * rate }, (_value, at) => 0.5 * Math.sin(at / 4));
  const silence = (seconds: number) => Array<number>(seconds * rate).fill(0);
  const voice = { generate: async () => Audio.of(Float32Array.from([...tone(0.3), ...silence(0.1), ...tone(0.3)]), rate) };
  const store = new InMemoryVoiceStore();
  const useCase = new GenerateVoices({ voice, phonemizer: new FakePhonemizer(), store, aligner: new FakeAligner() });
  await useCase.run(project({ texts: ['Oi, tudo bem.'] }));
  const record = await store.read('1');
  assert.ok(Math.abs(record.durationSeconds - (0.3 + 0.2 + 0.3)) < 0.02, `duração ${record.durationSeconds}`);
});

test('with the qwen voice, each line is asked with its feeling: the style gets the hints of the expression and punctuation', async () => {
  const { voice, useCase } = build();
  await useCase.run(project({ texts: ['Viu?'], style: 'Fale em português do Brasil', emotion: true, expression: 'excited' }));
  assert.equal(voice.requests[0]!.style, 'Fale em português do Brasil. Nesta fala: com empolgação, perguntando, com curiosidade, subindo o tom no fim.');
});

test('with kokoro the line takes a pace (project pace, a step faster when excited) and the pace enters the hash', async () => {
  const { voice, store, useCase } = build();
  await useCase.run(project({ texts: ['Vamos!'], provider: 'kokoro', pace: 0.9, expression: 'excited' }));
  assert.equal(voice.requests[0]!.pace, 0.945);
  const first = (await store.read('1')).hash;
  await useCase.run(project({ texts: ['Vamos!'], provider: 'kokoro', pace: 1 }));
  assert.notEqual((await store.read('1')).hash, first);
});

test('a character voice pitch goes to the request and the hash (the saved line is shifted, same length)', async () => {
  const { voice, store, useCase } = build();
  await useCase.run(project({ texts: ['Oi, eu sou a Ana.'], provider: 'kokoro', pitch: 3 }));
  assert.equal(voice.requests[0]!.pitch, 3);
  const raised = await store.read('1');
  await useCase.run(project({ texts: ['Oi, eu sou a Ana.'], provider: 'kokoro' }));
  const plain = await store.read('1');
  assert.notEqual(raised.hash, plain.hash);
  assert.ok(Math.abs(raised.durationSeconds - plain.durationSeconds) < 0.01);
});
