import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RecordedVoice } from '../../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../../src/application/use-cases/BuildTimeline.ts';
import { partMusic } from '../../../src/application/use-cases/timelineMusic.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { cutCards } from '../../../src/domain/episode/cutCards.ts';
import { partCut } from '../../../src/domain/episode/PartCut.ts';
import { BASE_VOLUME, type MusicChoice } from '../../../src/domain/music/MusicSettings.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { DEFAULT_LOOK } from '../../../src/domain/series/Series.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { FakeMusicLibrary } from '../../doubles/FakeMusicLibrary.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';

const LINES = 10;
const narrator = Character.of(CharacterId.NARRATOR, { name: 'Narrador', parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' });
const CUT = { ...cutCards({ number: 2, last: false, closing: true, language: Language.PORTUGUESE }), look: DEFAULT_LOOK };

// Dialogue: every line opens a scene and follows the one before after the short default pause (no holds).
function project(music?: MusicChoice): Project {
  const list = Array.from({ length: LINES }, (_unused, index) =>
    Line.of(CharacterId.NARRATOR, { id: String(index + 1), chapter: Chapter.of(1), text: 'Era uma vez', scene: { type: 'title', overline: 'A', title: 'Oi' } }));
  const profile = { title: 'T', format: 'story' as const, language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, voice: { provider: 'qwen' as const }, audience: 'kids' as const, music };
  return Project.of(profile, { cast: Cast.of([narrator]), script: Script.of(['A'], Lines.of(list)), warnings: [] });
}

const voice = (lineId: string): RecordedVoice => ({ file: `voice/${lineId}.wav`, hash: 'h', durationSeconds: 2, envelope: Array(60).fill(0.5), visemes: 'A'.repeat(60) });

async function cutOf(music?: MusicChoice) {
  const store = new InMemoryVoiceStore();
  Array.from({ length: LINES }, (_unused, index) => store.records.set(String(index + 1), voice(String(index + 1))));
  const library = new FakeMusicLibrary();
  const chosen = project(music);
  const full = await new BuildTimeline({ store, music: library }).run(chosen);
  return { full, cut: partCut(full, { lineIds: ['4', '5', '6'], music: partMusic(chosen, full, library) }, CUT) };
}

const levelAt = (keyframes: readonly [number, number][], frame: number): number => keyframes.filter(([at]) => at <= frame).at(-1)![1];
const loudest = (keyframes: readonly [number, number][]): number => Math.max(...keyframes.map(([, level]) => level));

test('in dialogue with short pauses, the call card still plays the bed at the project\'s base level', async () => {
  const { full, cut } = await cutOf();
  assert.ok(loudest(full.music![0]!.keyframes) < BASE_VOLUME.kids, 'the full bed never reaches its base: its keyframes cannot tell the base');
  const [cue, ...rest] = cut.music!;
  assert.deepEqual(rest, []);
  assert.deepEqual([cue!.file, cue!.from, cue!.duration], ['music-pack/bunny-hop.ogg', 0, cut.totalFrames + 90]);
  assert.deepEqual(cue!.keyframes[0], [0, 0]);
  assert.equal(levelAt(cue!.keyframes, cut.totalFrames + 30), BASE_VOLUME.kids);
  assert.deepEqual(cue!.keyframes.at(-1), [cut.totalFrames + 90, 0]);
});

test('the project volume factor sets the cut\'s base, as in the full render', async () => {
  const { cut } = await cutOf({ track: 'dark-cave', volume: 1.5 });
  const [cue] = cut.music!;
  assert.equal(cue!.file, 'music-pack/dark-cave.ogg');
  assert.ok(Math.abs(levelAt(cue!.keyframes, cut.totalFrames + 30) - 1.5 * BASE_VOLUME.kids) < 1e-9, JSON.stringify(cue!.keyframes));
});
