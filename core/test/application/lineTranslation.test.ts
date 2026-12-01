import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RecordedVoice } from '../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../src/application/use-cases/BuildTimeline.ts';
import { currentVoice } from '../../src/application/use-cases/voiceHash.ts';
import { Cast } from '../../src/domain/cast/Cast.ts';
import { Character } from '../../src/domain/cast/Character.ts';
import { srtOf } from '../../src/domain/caption/Srt.ts';
import { Project } from '../../src/domain/project/Project.ts';
import { Chapter } from '../../src/domain/script/Chapter.ts';
import { Line, type LineData } from '../../src/domain/script/Line.ts';
import { Lines } from '../../src/domain/script/Lines.ts';
import { Script } from '../../src/domain/script/Script.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../src/domain/values/CharacterId.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { authoredLineSchema, lineSchema } from '../../src/infrastructure/schema/scriptSchema.ts';
import { lineToDomain } from '../../src/infrastructure/schema/toDomain.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';

const narrator = Character.of(CharacterId.NARRATOR, { name: 'Narrador', parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' });
const TITLE = { type: 'title', overline: 'A', title: 'Oi' } as const;
type Data = Omit<LineData, 'chapter'>;

const italian: Data = { id: '1', text: 'Chi sei?', pronunciation: 'kí sêi?', translation: 'Quem é você?', scene: TITLE };
const plain: Data = { id: '2', text: 'Era uma vez' };
const silent: Data = { id: '3', text: '', performedBy: { silence: 3 }, translation: 'Ano do Senhor de 1260' };

function project(lines: readonly Data[]): Project {
  const list = lines.map((data) => Line.of(CharacterId.NARRATOR, { ...data, chapter: Chapter.of(1) }));
  const profile = { title: 'T', format: 'story' as const, language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, voice: { provider: 'qwen' as const } };
  return Project.of(profile, { cast: Cast.of([narrator]), script: Script.of(['A'], Lines.of(list)), warnings: [] });
}

const voiceOf = (data: Data): RecordedVoice => {
  const frames = data.performedBy?.silence === undefined ? 60 : 90;
  return { file: `voice/${data.id}.wav`, hash: 'h', durationSeconds: frames / 30, envelope: Array(frames).fill(0.5), visemes: 'A'.repeat(frames), words: [] };
};

async function props(lines: readonly Data[]) {
  const store = new InMemoryVoiceStore();
  lines.forEach((data) => store.records.set(data.id, voiceOf(data)));
  return new BuildTimeline({ store, music: new FakeMusicLibrary() }).run(project(lines));
}

test('a line may carry the translation of what it says; the script AI does not write one', () => {
  const json = { id: '01', chapter: 1, speaker: 'perina', text: 'Chi sei?', translation: 'Quem é você?' };
  assert.equal(lineToDomain(lineSchema.parse(json)).translation(), 'Quem é você?');
  assert.equal(lineToDomain(lineSchema.parse({ ...json, translation: undefined })).translation(), undefined);
  assert.equal(lineSchema.safeParse({ ...json, translation: '' }).success, false);
  assert.equal(authoredLineSchema.safeParse(json).success, false);
});

test('the segment of a translated line carries the translation; any other segment keeps its shape', async () => {
  const [spoken, other, quiet] = (await props([italian, plain, silent])).segments;
  assert.equal(spoken!.translation, 'Quem é você?');
  assert.equal('translation' in other!, false);
  assert.equal(quiet!.translation, 'Ano do Senhor de 1260');
});

test('the translation is only on screen: the voice of the line keeps its hash', async () => {
  const voice = { generate: async () => { throw new Error('unused'); } } as never;
  const withTranslation = await currentVoice(project([italian]), project([italian]).script().lines().each()[0]!, voice);
  const without = { ...italian, translation: undefined };
  const before = await currentVoice(project([without]), project([without]).script().lines().each()[0]!, voice);
  assert.equal(withTranslation.hash, before.hash);
});

test('the srt gives the translation as a second line of the cue; a silent translated line gets a cue of its own', async () => {
  const built = await props([italian, silent]);
  const words = [{ text: 'Chi', start: 0, end: 10 }, { text: 'sei?', start: 12, end: 30 }];
  const [spoken, quiet] = built.segments;
  const srt = srtOf({ ...built, segments: [{ ...spoken!, words }, quiet!] });
  const cues = srt.trim().split('\n\n');
  assert.equal(cues.length, 2);
  assert.match(cues[0]!, /\nChi sei\?\nQuem é você\?$/);
  assert.match(cues[1]!, /\nAno do Senhor de 1260$/);
});
