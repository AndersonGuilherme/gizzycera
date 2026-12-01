import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { RecordedVoice } from '../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../src/application/use-cases/BuildTimeline.ts';
import { partMusic } from '../../src/application/use-cases/timelineMusic.ts';
import { Cast } from '../../src/domain/cast/Cast.ts';
import { Character } from '../../src/domain/cast/Character.ts';
import { cutCards } from '../../src/domain/episode/cutCards.ts';
import { partCut } from '../../src/domain/episode/PartCut.ts';
import { BASE_VOLUME, DUCKED_VOLUME } from '../../src/domain/music/MusicSettings.ts';
import { Project } from '../../src/domain/project/Project.ts';
import { Chapter } from '../../src/domain/script/Chapter.ts';
import { Line, type LineData } from '../../src/domain/script/Line.ts';
import { Lines } from '../../src/domain/script/Lines.ts';
import { Script } from '../../src/domain/script/Script.ts';
import { DEFAULT_LOOK } from '../../src/domain/series/Series.ts';
import { AspectRatio } from '../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../src/domain/values/CharacterId.ts';
import { Language } from '../../src/domain/values/Language.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { InMemoryVoiceStore } from '../doubles/InMemoryVoiceStore.ts';

const narrator = Character.of(CharacterId.NARRATOR, { name: 'Narrador', parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' });
const CUT = { ...cutCards({ number: 2, last: false, closing: true, language: Language.PORTUGUESE }), look: DEFAULT_LOOK };
const TITLE = { type: 'title', overline: 'A', title: 'Oi' } as const;
type Data = Omit<LineData, 'chapter'>;

const spoken = (id: string): Data => ({ id, text: 'Era uma vez', scene: TITLE });
const silent = (id: string): Data => ({ id, text: '', performedBy: { silence: 3 } });
const sneeze = (id: string): Data => ({ id, text: 'ATCHIM!', performedBy: { sfx: 'sneeze-big' } });

function project(lines: readonly Data[]): Project {
  const list = lines.map((data) => Line.of(CharacterId.NARRATOR, { ...data, chapter: Chapter.of(1) }));
  const profile = { title: 'T', format: 'story' as const, language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, voice: { provider: 'qwen' as const }, audience: 'kids' as const };
  return Project.of(profile, { cast: Cast.of([narrator]), script: Script.of(['A'], Lines.of(list)), warnings: [] });
}

// A spoken line: 2 s with the mouth open; a silent line: 3 s of rest (as the voice stage saves them).
const voiceOf = (data: Data): RecordedVoice => {
  const frames = data.performedBy?.silence === undefined ? 60 : 90;
  const opening = data.performedBy?.silence === undefined ? 0.5 : 0;
  return { file: `voice/${data.id}.wav`, hash: 'h', durationSeconds: frames / 30, envelope: Array(frames).fill(opening), visemes: 'A'.repeat(frames) };
};

async function timeline(lines: readonly Data[]) {
  const store = new InMemoryVoiceStore();
  lines.forEach((data) => store.records.set(data.id, voiceOf(data)));
  const library = new FakeMusicLibrary();
  const made = project(lines);
  const full = await new BuildTimeline({ store, music: library }).run(made);
  return { full, made, library };
}

const levelAt = (keyframes: readonly [number, number][], frame: number): number => keyframes.filter(([at]) => at <= frame).at(-1)![1];

test('an old project with no silent line renders byte for byte as before', async () => {
  const { full } = await timeline([spoken('1'), spoken('2'), spoken('3')]);
  const digest = createHash('sha256').update(JSON.stringify(full)).digest('hex');
  assert.equal(digest, 'd78fde65e42e24fcf25d78b94bfb465b6060a2080eb8ca89be8f1613c072365a', 'pinned before silent lines left the ducking');
});

test('the bed rises back to its base during a silent line between two spoken ones', async () => {
  const { full } = await timeline([spoken('1'), silent('2'), spoken('3')]);
  const [, quiet] = full.segments;
  const keyframes = full.music![0]!.keyframes;
  assert.equal(levelAt(keyframes, full.segments[0]!.start + 30), DUCKED_VOLUME, 'under the first line');
  assert.equal(levelAt(keyframes, quiet!.start + 45), BASE_VOLUME.kids, 'in the middle of the silence');
});

test('a sneeze is no speech either: the bed is not ducked under it', async () => {
  const { full } = await timeline([spoken('1'), sneeze('2'), spoken('3')]);
  const [, sneezed] = full.segments;
  assert.equal(levelAt(full.music![0]!.keyframes, sneezed!.start + 30), BASE_VOLUME.kids);
});

test('a part cut over a silent line lets its bed rise there too', async () => {
  const { full, made, library } = await timeline([spoken('1'), spoken('2'), silent('3'), spoken('4')]);
  const cut = partCut(full, { lineIds: ['2', '3', '4'], music: partMusic(made, full, library) }, CUT);
  const quiet = cut.segments[1]!;
  assert.equal(levelAt(cut.music![0]!.keyframes, quiet.start + 45), BASE_VOLUME.kids);
});
