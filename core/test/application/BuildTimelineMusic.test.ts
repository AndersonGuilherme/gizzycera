import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RecordedVoice } from '../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../src/application/use-cases/BuildTimeline.ts';
import { inPackFolder } from '../../src/application/use-cases/timelineMusic.ts';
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
import { VideoClock } from '../../src/domain/video/VideoClock.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';

// `gaps`: a 3 s hold after each line, so the bed rises to its base level between them.
type Setup = Readonly<{ music?: MusicChoice; lines?: readonly (MusicChoice | undefined)[]; audience?: Audience; gaps?: boolean }>;

const narrator = Character.of(CharacterId.NARRATOR, { name: 'Narrador', parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' });

function project({ music, lines = [undefined, undefined, undefined], audience, gaps }: Setup): Project {
  const list = lines.map((choice, index) =>
    Line.of(CharacterId.NARRATOR, { id: String(index + 1), chapter: Chapter.of(1), text: 'Era uma vez', scene: { type: 'title', overline: 'A', title: 'Oi' }, ...(choice === undefined ? {} : { music: choice }), ...(gaps ? { holdAfter: { seconds: 3, label: '' } } : {}) }));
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

test('a kids project without music plays the kids default track over the whole video, through the still tail', async () => {
  const props = await build({ audience: 'kids' });
  const clock = VideoClock.of(props.totalFrames);
  const toEnd = clock.durationInFrames() - clock.leadIn();
  assert.equal(props.music!.length, 1);
  assert.deepEqual({ ...props.music![0], keyframes: undefined }, { file: 'music-pack/bunny-hop.ogg', from: 0, duration: toEnd, keyframes: undefined });
  assert.deepEqual(props.music![0]!.keyframes.at(-1), [toEnd, 0], 'the fade out ends with the video');
});

test('only the last stretch reaches the end of the video; the one before ends where the next starts', async () => {
  const props = await build({ audience: 'kids', lines: [undefined, { track: 'sunny-day' }, undefined] });
  const clock = VideoClock.of(props.totalFrames);
  const [first, last] = props.music!;
  assert.equal(first!.duration, last!.from);
  assert.equal(clock.toVideo(last!.from + last!.duration), clock.durationInFrames());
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
    { file: 'music-pack/bunny-hop.ogg', from: 0, duration: second.start },
    { file: 'music-pack/sunny-day.ogg', from: second.start, duration: third.start - second.start },
  ]);
});

test('project music plays from the start; an own file keeps its project path; false silences even an audience', async () => {
  assert.equal((await build({ music: { track: 'dark-cave' } })).music![0]!.file, 'music-pack/dark-cave.ogg');
  assert.equal((await build({ audience: 'kids', music: { file: 'audio/mine.ogg' } })).music![0]!.file, 'audio/mine.ogg');
  assert.deepEqual((await build({ audience: 'kids', music: false })).music, []);
});

test('a line setting only a volume keeps the bed playing (own file or pack track) at that volume', async () => {
  const own = await build({ gaps: true, music: { file: 'audio/mine.ogg' }, lines: [undefined, { volume: 0.8 }, undefined] });
  assert.deepEqual(own.music!.map(({ file }) => file), ['audio/mine.ogg', 'audio/mine.ogg']);
  // The same cues as writing the file again with the new volume.
  const spelled = await build({ gaps: true, music: { file: 'audio/mine.ogg' }, lines: [undefined, { file: 'audio/mine.ogg', volume: 0.8 }, undefined] });
  assert.deepEqual(own.music, spelled.music);
  const peak = (cue: { keyframes: [number, number][] }) => Math.max(...cue.keyframes.map(([, level]) => level));
  assert.equal(peak(own.music![0]!), BASE_VOLUME.general);
  assert.ok(Math.abs(peak(own.music![1]!) - 0.8 * BASE_VOLUME.general) < 1e-9, JSON.stringify(own.music![1]!.keyframes));
  const pack = await build({ audience: 'kids', music: { track: 'dark-cave' }, lines: [undefined, { volume: 1.2 }, undefined] });
  assert.deepEqual(pack.music!.map(({ file }) => file), ['music-pack/dark-cave.ogg', 'music-pack/dark-cave.ogg']);
  const spelledPack = await build({ audience: 'kids', music: { track: 'dark-cave' }, lines: [undefined, { track: 'dark-cave', volume: 1.2 }, undefined] });
  assert.deepEqual(pack.music, spelledPack.music);
});

test('after false, a volume-only line plays the audience default; an unknown id plays nothing', async () => {
  const props = await build({ audience: 'kids', lines: [false, { volume: 1.5 }, { track: 'nope' }] });
  assert.deepEqual(props.music!.map(({ file }) => file), ['music-pack/bunny-hop.ogg']);
});

test('an own file under the reserved music-pack/ folder never plays (the check names it)', async () => {
  assert.deepEqual((await build({ music: { file: 'music-pack/sunny-day.ogg' } })).music, []);
});

test('the reserved folder is found after resolving ./.. and whatever the case', async () => {
  for (const file of ['a/../music-pack/x.ogg', 'Music-Pack/x.ogg', './music-pack/x.ogg', 'MUSIC-PACK\\x.ogg']) assert.equal(inPackFolder(file), true, file);
  for (const file of ['music-pack/../mine.ogg', 'music/x.ogg', 'a/music-pack/x.ogg', '']) assert.equal(inPackFolder(file), false, file);
  assert.deepEqual((await build({ music: { file: 'a/../Music-Pack/sunny-day.ogg' } })).music, []);
});

test('the first line setting music overrides the project music from frame 0', async () => {
  const props = await build({ music: { track: 'dark-cave' }, lines: [{ track: 'sunny-day' }, undefined, undefined] });
  assert.deepEqual(props.music!.map(({ file, from }) => ({ file, from })), [{ file: 'music-pack/sunny-day.ogg', from: 0 }]);
});

test('a project with an audience cuts between scenes without the automatic whoosh; an old project keeps it', async () => {
  const whooshes = (props: Awaited<ReturnType<typeof build>>) => props.soundEffects.filter(({ sound }) => sound === 'whoosh').length;
  assert.equal(whooshes(await build({ audience: 'kids' })), 0);
  assert.equal(whooshes(await build({})), 2);
});
