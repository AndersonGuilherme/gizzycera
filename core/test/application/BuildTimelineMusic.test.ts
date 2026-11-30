import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RecordedVoice } from '../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../src/application/use-cases/BuildTimeline.ts';
import { Cast } from '../../src/domain/cast/Cast.ts';
import { Character } from '../../src/domain/cast/Character.ts';
import { BASE_VOLUME, DUCKED_VOLUME, type MusicChoice } from '../../src/domain/music/MusicSettings.ts';
import type { Audience } from '../../src/domain/project/Audience.ts';
import { Project } from '../../src/domain/project/Project.ts';
import { Chapter } from '../../src/domain/script/Chapter.ts';
import { Line } from '../../src/domain/script/Line.ts';
import { Lines } from '../../src/domain/script/Lines.ts';
import { Script } from '../../src/domain/script/Script.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../src/domain/values/CharacterId.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';

type Setup = Readonly<{ music?: MusicChoice; lines?: readonly (MusicChoice | undefined)[]; audience?: Audience }>;

const narrator = Character.of(CharacterId.NARRATOR, { name: 'Narrador', parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' });

function project({ music, lines = [undefined, undefined, undefined], audience }: Setup): Project {
  const list = lines.map((choice, index) =>
    Line.of(CharacterId.NARRATOR, { id: String(index + 1), chapter: Chapter.of(1), text: 'Era uma vez', scene: { type: 'title', overline: 'A', title: 'Oi' }, ...(choice === undefined ? {} : { music: choice }) }));
  const profile = { title: 'T', format: 'story' as const, language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, voice: { provider: 'qwen' as const }, music, audience };
  return Project.of(profile, { cast: Cast.of([narrator]), script: Script.of(['A'], Lines.of(list)), warnings: [] });
}

const voice = (lineId: string): RecordedVoice => ({ file: `voice/${lineId}.wav`, hash: 'h', durationSeconds: 2, envelope: Array(60).fill(0.5), visemes: 'A'.repeat(60) });

function build(setup: Setup, withLibrary = true) {
  const store = new InMemoryVoiceStore();
  (setup.lines ?? [1, 2, 3]).forEach((_line, index) => store.records.set(String(index + 1), voice(String(index + 1))));
  return new BuildTimeline({ store, ...(withLibrary ? { music: new FakeMusicLibrary() } : {}) }).run(project(setup));
}

test('an old project (no audience, no music) gets an empty music list', async () => {
  assert.deepEqual((await build({})).music, []);
  assert.deepEqual((await build({}, false)).music, []);
});

test('a kids project without music plays the kids default track over the whole video', async () => {
  const props = await build({ audience: 'kids' });
  assert.equal(props.music!.length, 1);
  assert.deepEqual({ ...props.music![0], keyframes: undefined }, { file: 'music/bunny-hop.ogg', from: 0, duration: props.totalFrames, keyframes: undefined });
});

test('the music dips under the speech of the lines (their start .. start + lineDuration)', async () => {
  const props = await build({ audience: 'general' });
  const [cue] = props.music!;
  const second = props.segments[1]!;
  const levelAt = (frame: number) => cue!.keyframes.filter(([at]) => at <= frame).at(-1)![1];
  assert.equal(levelAt(second.start + 10), DUCKED_VOLUME, JSON.stringify(cue!.keyframes));
  assert.ok(cue!.keyframes.every(([, level]) => level <= BASE_VOLUME.general));
});

test('a line with a track changes the music from its start; false stops it', async () => {
  const props = await build({ audience: 'kids', lines: [undefined, { track: 'sunny-day' }, false] });
  const [second, third] = [props.segments[1]!, props.segments[2]!];
  assert.deepEqual(props.music!.map(({ file, from, duration }) => ({ file, from, duration })), [
    { file: 'music/bunny-hop.ogg', from: 0, duration: second.start },
    { file: 'music/sunny-day.ogg', from: second.start, duration: third.start - second.start },
  ]);
});

test('project music plays from the start; an own file keeps its project path; false silences even an audience', async () => {
  assert.equal((await build({ music: { track: 'dark-cave' } })).music![0]!.file, 'music/dark-cave.ogg');
  assert.equal((await build({ audience: 'kids', music: { file: 'audio/mine.ogg' } })).music![0]!.file, 'audio/mine.ogg');
  assert.deepEqual((await build({ audience: 'kids', music: false })).music, []);
});

test('a line setting only a volume plays the default track at that volume; an unknown id plays nothing', async () => {
  const props = await build({ audience: 'kids', lines: [undefined, { volume: 1.5 }, { track: 'nope' }] });
  assert.deepEqual(props.music!.map(({ file }) => file), ['music/bunny-hop.ogg', 'music/bunny-hop.ogg']);
});

test('the first line setting music overrides the project music from frame 0', async () => {
  const props = await build({ music: { track: 'dark-cave' }, lines: [{ track: 'sunny-day' }, undefined, undefined] });
  assert.deepEqual(props.music!.map(({ file, from }) => ({ file, from })), [{ file: 'music/sunny-day.ogg', from: 0 }]);
});
