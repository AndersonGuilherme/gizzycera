import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GenerateVoices } from '../../src/application/use-cases/GenerateVoices.ts';
import type { VoiceRequest } from '../../src/application/ports/VoiceProvider.ts';
import { Cast } from '../../src/domain/cast/Cast.ts';
import { Character } from '../../src/domain/cast/Character.ts';
import type { Audience } from '../../src/domain/project/Audience.ts';
import { Project } from '../../src/domain/project/Project.ts';
import { Chapter } from '../../src/domain/script/Chapter.ts';
import { Line } from '../../src/domain/script/Line.ts';
import { Lines } from '../../src/domain/script/Lines.ts';
import { Script } from '../../src/domain/script/Script.ts';
import { currentVoice } from '../../src/application/use-cases/voiceHash.ts';
import { deliveryStyle } from '../../src/domain/speech/LineDelivery.ts';
import { Audio } from '../../src/domain/speech/Audio.ts';
import { innerPauses } from '../../src/domain/speech/PunctuationPauses.ts';
import { CharacterId } from '../../src/domain/values/CharacterId.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { FakeAligner } from '../doubles/FakeAligner.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';
import { FakePhonemizer } from '../doubles/FakePhonemizer.ts';
import { FakeVoice } from '../doubles/FakeVoice.ts';

type Options = Readonly<{ text?: string; audience?: Audience; provider?: 'qwen' | 'kokoro' | 'fish' | 'gemini'; emotion?: boolean; pitch?: number; pace?: number; linePause?: number; paceScale?: number }>;

const RATE = 24000;
const tone = (seconds: number) => Array.from({ length: Math.round(seconds * RATE) }, (_value, at) => 0.5 * Math.sin(at / 4));
const silence = (seconds: number) => Array<number>(Math.round(seconds * RATE)).fill(0);
// Five words over 4 s of continuous speech: 1.25 words per second, far slower than any target.
const SLOW_TEXT = 'Oi, eu sou a Ana.';
const slowVoice = (recorded = false) => ({ generate: async () => Audio.of(Float32Array.from(tone(4)), RATE), recorded: async () => recorded });

const optional = (fields: Record<string, number | undefined>) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

function project({ text = SLOW_TEXT, audience, provider = 'qwen', emotion = false, pitch, pace, linePause, paceScale }: Options = {}): Project {
  const ana = CharacterId.of('ana');
  const voice = { id: 'vivian', ...optional({ pitch, paceScale }) };
  const character = Character.of(ana, { name: 'Ana', rig: 'test', parameters: {}, voice, defaultExpression: 'neutral' });
  const lines = [Line.of(ana, { id: '1', chapter: Chapter.of(1), text })];
  return Project.of(
    { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, captionStyle: 'words', voice: { provider, emotion, pace, linePause }, audience },
    { cast: Cast.of([character]), script: Script.of(['Abertura'], Lines.of(lines)), warnings: [] },
  );
}

function build(voice: { generate(request: VoiceRequest): Promise<Audio>; recorded?(request: VoiceRequest): Promise<boolean> } = new FakeVoice()) {
  const store = new InMemoryVoiceStore();
  return { store, useCase: new GenerateVoices({ voice, phonemizer: new FakePhonemizer(), store, aligner: new FakeAligner() }) };
}

test('a slow generated line of a project with an audience is sped up (at most 1.25×) and reported still slow', async () => {
  const plain = build(slowVoice());
  await plain.useCase.run(project());
  const { store, useCase } = build(slowVoice());
  const report = await useCase.run(project({ audience: 'general' }));
  const record = await store.read('1');
  assert.equal(record.paceFactor, 1.25);
  assert.ok(record.wordsPerSecond !== undefined && record.wordsPerSecond < 2.2);
  assert.ok(record.durationSeconds < (await plain.store.read('1')).durationSeconds - 0.5, `duração ${record.durationSeconds}`);
  assert.deepEqual(report, { generated: ['1'], skipped: [], slow: ['1'] });
});

test('the person\'s own recording is never sped up: no pace factor, the same audio as without an audience', async () => {
  const plain = build(slowVoice(true));
  await plain.useCase.run(project());
  const { store, useCase } = build(slowVoice(true));
  const report = await useCase.run(project({ audience: 'general' }));
  const record = await store.read('1');
  assert.equal(record.paceFactor, undefined);
  assert.equal(record.durationSeconds, (await plain.store.read('1')).durationSeconds);
  assert.deepEqual(report.slow, []);
});

test('without an audience the hash is the one from before the pace correction and nothing is paced', async () => {
  const { store, useCase } = build();
  await useCase.run(project());
  const record = await store.read('1');
  // Pinned on the code before this change (FakeVoice, qwen, no tuning).
  assert.equal(record.hash, '04f1f3702309e602d4f27caff13bc37133ce5511');
  assert.equal(record.durationSeconds, 1.328625);
  assert.equal(record.paceFactor, undefined);
  assert.equal(record.wordsPerSecond, undefined);
  const tuned = build();
  await tuned.useCase.run(project({ provider: 'kokoro', pitch: 3, pace: 0.9, linePause: 0.4 }));
  assert.equal((await tuned.store.read('1')).hash, '4888069c93ee6e83c9d93dbd60684e6e02b10d93');
});

test('an audience changes the hash of a generated line, not of a recorded one', async () => {
  const hashOf = async (voice: ReturnType<typeof slowVoice>, audience?: Audience) => {
    const { store, useCase } = build(voice);
    await useCase.run(project({ audience }));
    return (await store.read('1')).hash;
  };
  assert.notEqual(await hashOf(slowVoice(), 'kids'), await hashOf(slowVoice()));
  assert.equal(await hashOf(slowVoice(true), 'kids'), await hashOf(slowVoice(true)));
});

test('a character pace scale lowers its target: a slow turtle (0.7) in pt-BR general aims at 2.2 × 0.7 = 1.54 words per second', async () => {
  const { store, useCase } = build(slowVoice());
  await useCase.run(project({ audience: 'general', paceScale: 0.7 }));
  // 1.54 / 1.25 words per second = 1.232: below the 1.25 limit, so the scaled target shows.
  assert.equal((await store.read('1')).paceFactor, 1.23);
  const unscaled = build(slowVoice());
  await unscaled.useCase.run(project({ audience: 'general', paceScale: 1 }));
  assert.notEqual((await store.read('1')).hash, (await unscaled.store.read('1')).hash);
});

test('general and kids lines with the same rounded target (2.2 × 1.0 vs 2.0 × 1.1) still differ: the audience line pause is hashed', async () => {
  const general = build(slowVoice());
  await general.useCase.run(project({ audience: 'general', paceScale: 1 }));
  const kids = build(slowVoice());
  await kids.useCase.run(project({ audience: 'kids', paceScale: 1.1 }));
  assert.equal((await general.store.read('1')).paceFactor, (await kids.store.read('1')).paceFactor);
  assert.notEqual((await general.store.read('1')).hash, (await kids.store.read('1')).hash);
});

// The longest run of silent samples, in seconds.
function longestSilence(audio: Audio): number {
  const samples = audio.samples();
  let [longest, run] = [0, 0];
  samples.forEach((sample) => {
    run = Math.abs(sample) < 1e-6 ? run + 1 : 0;
    longest = Math.max(longest, run);
  });
  return longest / audio.rate();
}

test('a 1 s pause between sentences is capped, yet kept at least the sentence pause of the audience (0.28 s)', async () => {
  const voice = { generate: async () => Audio.of(Float32Array.from([...tone(0.6), ...silence(1), ...tone(1)]), RATE) };
  const { store, useCase } = build(voice);
  await useCase.run(project({ text: 'Oi. Tudo bem com você?', audience: 'general' }));
  const gap = longestSilence(store.audios.get('1')!);
  assert.ok(gap >= innerPauses(0.2).sentence - 0.01 && gap <= 0.4 + 0.01, `pausa ${gap}`);
});

const lineOf = (target: Project) => target.script().lines().each()[0]!;
const currentOf = (target: Project) => currentVoice(target, lineOf(target), new FakeVoice());

test('a Gemini project with an audience gets the paced delivery style of the line; voice.emotion false keeps the raw style', async () => {
  const gemini = project({ provider: 'gemini', emotion: true, audience: 'general' });
  const character = gemini.cast().character(lineOf(gemini).speaker());
  const { style, personality } = { style: character.voice().style, personality: character.personality() };
  const expected = deliveryStyle(lineOf(gemini), { style, personality, paced: true }, gemini.language());
  assert.equal((await currentOf(gemini)).request.style, expected);
  assert.notEqual(expected, style);
  const plain = project({ provider: 'gemini', emotion: false, audience: 'general' });
  assert.equal((await currentOf(plain)).request.style, style);
});

test('the hashes of a qwen and a fish project keep what they were before Gemini existed', async () => {
  const hashOf = async (provider: 'qwen' | 'fish') => (await currentOf(project({ provider, emotion: true, audience: 'general' }))).hash;
  // Pinned on the code before this change.
  assert.equal(await hashOf('qwen'), 'dcc600f8339b1be322fc6bdfbdee35d912373065');
  assert.equal(await hashOf('fish'), '600b24fddb9393c88e1fd6cfe8726fc515c5f394');
});
