import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projectFiles } from '../../../src/infrastructure/render/projectFiles.ts';
import type { SegmentJson, VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import { FakeMusicLibrary } from '../../doubles/FakeMusicLibrary.ts';

type Partial = Readonly<{ scene: SegmentJson['scene']; audio?: string; beats?: SegmentJson['beats'] }>;

function segment({ scene, audio, beats = [] }: Partial): SegmentJson {
  return {
    lineId: '1', speaker: 'ana', chapter: 1, start: 0, lineDuration: 30, totalDuration: 30, scene, sceneKey: 0,
    words: [], beats, states: {}, audio,
  };
}

function props(segments: SegmentJson[]): VideoProps {
  return {
    fps: 30, width: 1080, height: 1920, language: 'pt-BR', format: 'story', captionStyle: 'words', title: 'T',
    chapters: ['A'], totalFrames: 30, segments, cast: [], soundEffects: [],
  };
}

const scenario = (image?: string) => ({ type: 'scenario' as const, background: { image, vector: 'room' }, characters: [] });

async function projectWith(files: string[]): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-files-'));
  for (const file of files) {
    await mkdir(join(folder, file, '..'), { recursive: true });
    await writeFile(join(folder, file), 'x');
  }
  return folder;
}

test('the scenario images of the script are staged at the same relative path as the voices', async () => {
  const folder = await projectWith(['scenarios/room.png', 'voice/1.wav']);
  const files = projectFiles(props([segment({ scene: scenario('scenarios/room.png'), audio: 'voice/1.wav' })]), folder);
  assert.deepEqual(files, [
    { from: join(folder, 'voice/1.wav'), at: 'voice/1.wav', project: folder },
    { from: join(folder, 'scenarios/room.png'), at: 'scenarios/room.png', project: folder },
  ]);
  await rm(folder, { recursive: true, force: true });
});

test('an image a beat switches to is staged too, each image once', async () => {
  const folder = await projectWith(['a.png', 'b.png']);
  const beats = [{ frame: 10, changes: { background: { image: 'b.png' } } }, { frame: 20, changes: { background: { image: 'a.png' } } }];
  const files = projectFiles(props([segment({ scene: scenario('a.png'), beats }), segment({ scene: scenario('a.png') })]), folder);
  assert.deepEqual(files.map((file) => file.at), ['a.png', 'b.png']);
  await rm(folder, { recursive: true, force: true });
});

test('a missing image is not staged (the render falls back to the vector background), lesson scenes have none', async () => {
  const folder = await projectWith([]);
  const lesson = { type: 'title' as const, title: 'Oi' } as unknown as SegmentJson['scene'];
  const files = projectFiles(props([segment({ scene: scenario('missing.png') }), segment({ scene: lesson }), segment({ scene: scenario() })]), folder);
  assert.deepEqual(files, []);
  await rm(folder, { recursive: true, force: true });
});

test('a beat image leaving the project folder is refused, never copied (the reproduction of the review)', async () => {
  const folder = await projectWith(['a/inside.png']);
  const beats = [{ frame: 0, changes: { background: { image: 'a/../../outside/x.png' } } }];
  assert.throws(() => projectFiles(props([segment({ scene: scenario(), beats })]), folder),
    /"a\/\.\.\/\.\.\/outside\/x\.png" sai da pasta do projeto/);
  await rm(folder, { recursive: true, force: true });
});

test('an image path naming a folder is a readable error naming the file', async () => {
  const folder = await projectWith(['scenarios/room.png']);
  assert.throws(() => projectFiles(props([segment({ scene: scenario('scenarios') })]), folder), /scenarios não é um arquivo \(fala 1, scene\.background\.image\)/);
  await rm(folder, { recursive: true, force: true });
});

test('a folder named by a beat image is an error naming the line and the beat field', async () => {
  const folder = await projectWith(['scenarios/room.png']);
  const beats = [{ frame: 5, changes: { pose: 'wave' } }, { frame: 10, changes: { background: { image: 'scenarios' } } }];
  assert.throws(() => projectFiles(props([segment({ scene: scenario('scenarios/room.png'), beats })]), folder),
    /scenarios não é um arquivo \(fala 1, beats\[1\]\.background\.image\)/);
  await rm(folder, { recursive: true, force: true });
});

const cue = (file: string) => ({ file, from: 0, duration: 30, keyframes: [[0, 0.16]] as [number, number][] });
const withMusic = (files: string[]): VideoProps => ({ ...props([]), music: files.map(cue) });

test('a pack track is staged from the music library at music-pack/<id>.ogg, an own file from the project, each once', async () => {
  const folder = await projectWith(['audio/mine.ogg', 'music/sunny-day.ogg']);
  const files = projectFiles(withMusic(['music-pack/sunny-day.ogg', 'audio/mine.ogg', 'music-pack/sunny-day.ogg', 'music/sunny-day.ogg']), folder, new FakeMusicLibrary());
  assert.deepEqual(files, [
    { from: '/pack/sunny-day.ogg', at: 'music-pack/sunny-day.ogg' },
    { from: join(folder, 'audio/mine.ogg'), at: 'audio/mine.ogg', project: folder },
    { from: join(folder, 'music/sunny-day.ogg'), at: 'music/sunny-day.ogg', project: folder },
  ]);
  await rm(folder, { recursive: true, force: true });
});

test('an own music file outside the project or missing is refused', async () => {
  const folder = await projectWith([]);
  assert.throws(() => projectFiles(withMusic(['../x.ogg']), folder, new FakeMusicLibrary()), /sai da pasta do projeto/);
  assert.throws(() => projectFiles(withMusic(['audio/none.ogg']), folder), /audio\/none\.ogg não foi encontrado na pasta do projeto/);
  assert.throws(() => projectFiles(withMusic(['music-pack/nope.ogg']), folder, new FakeMusicLibrary()), /music-pack\/nope\.ogg não é uma trilha do pacote/);
  await rm(folder, { recursive: true, force: true });
});

test('props without music (from before the option) stage no music', async () => {
  const folder = await projectWith([]);
  assert.deepEqual(projectFiles(props([]), folder), []);
  await rm(folder, { recursive: true, force: true });
});
