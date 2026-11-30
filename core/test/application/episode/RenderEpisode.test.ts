import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AssetFingerprint } from '../../../src/application/ports/AssetFingerprint.ts';
import type { RenderLedger } from '../../../src/application/ports/RenderLedger.ts';
import type { RecordedVoice } from '../../../src/application/ports/VoiceStore.ts';
import { BuildTimeline } from '../../../src/application/use-cases/BuildTimeline.ts';
import { CheckFailed } from '../../../src/application/use-cases/ProduceVideo.ts';
import type { Checker } from '../../../src/application/use-cases/RenderVideo.ts';
import { RenderEpisode, type EpisodeTarget } from '../../../src/application/use-cases/episode/RenderEpisode.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Character } from '../../../src/domain/cast/Character.ts';
import { DomainError } from '../../../src/domain/DomainError.ts';
import { Episode, type EpisodeJson } from '../../../src/domain/episode/Episode.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import type { VideoProps } from '../../../src/domain/timeline/VideoProps.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { FakeMusicLibrary } from '../../doubles/FakeMusicLibrary.ts';
import { FakeRenderer } from '../../doubles/FakeRenderer.ts';
import { InMemoryVoiceStore } from '../../doubles/InMemoryVoiceStore.ts';

const IDS = ['1', '2', '3', '4', '5', '6', '7'];
const FOLDER = '/projects/ep';
/** 1 hook, 2 title, 3-4 part 1, 5-6 part 2, 7 closing; every line opens a scene. */
const EPISODE: EpisodeJson = {
  version: 1,
  blocks: { hook: { from: '1', to: '1' }, title: { from: '2', to: '2' }, closing: { from: '7', to: '7' } },
  parts: [{ id: 'part-1', from: '3', to: '4', status: 'draft' }, { id: 'part-2', from: '5', to: '6', status: 'draft' }],
};
const narrator = Character.of(CharacterId.NARRATOR, { name: 'Narrador', parameters: {}, voice: { id: 'eric' }, defaultExpression: 'neutral' });

function project(texts: Readonly<Record<string, string>> = {}, episode: EpisodeJson | null = EPISODE): Project {
  const lines = IDS.map((id) => Line.of(CharacterId.NARRATOR, { id, chapter: Chapter.of(1), text: texts[id] ?? `Fala ${id}`, scene: { type: 'title', overline: 'A', title: `Cena ${id}` } }));
  const profile = { title: 'T', format: 'story' as const, language: Language.PORTUGUESE, aspect: AspectRatio.HORIZONTAL, voice: { provider: 'qwen' as const }, audience: 'kids' as const };
  return Project.of(profile, { cast: Cast.of([narrator]), script: Script.of(['A'], Lines.of(lines)), warnings: [], ...(episode ? { episode: Episode.of(episode, IDS) } : {}) });
}

const voice = (id: string): RecordedVoice => ({ file: `voice/${id}.wav`, hash: `h${id}`, durationSeconds: 2, envelope: Array(60).fill(0.5), visemes: 'A'.repeat(60) });

class InMemoryLedger implements RenderLedger {
  readonly hashes = new Map<string, string>();
  readonly log: string[];

  constructor(log: string[] = []) {
    this.log = log;
  }

  async current(folder: string, entry: Readonly<{ variant: string; hash: string }>): Promise<boolean> {
    return this.hashes.get(`${folder}:${entry.variant}`) === entry.hash;
  }

  async record(folder: string, entry: Readonly<{ variant: string; hash: string }>): Promise<void> {
    this.log.push('record');
    this.hashes.set(`${folder}:${entry.variant}`, entry.hash);
  }
}

/** The media files' fingerprint: `value` stands for their content (editing one in place changes it). */
class FakeFingerprint implements AssetFingerprint {
  value = 'media-1';
  readonly asked: Readonly<{ folder: string; props: VideoProps }>[] = [];

  async of(folder: string, props: VideoProps): Promise<string> {
    this.asked.push({ folder, props });
    return this.value;
  }
}

type Options = Readonly<{ check?: Checker; version?: string; log?: string[] }>;

function rig(options: Options = {}) {
  const store = new InMemoryVoiceStore();
  IDS.forEach((id) => store.records.set(id, voice(id)));
  const music = new FakeMusicLibrary();
  const log = options.log ?? [];
  const renderer = new FakeRenderer(log);
  const written: string[] = [];
  const captions = { write: async (_props: VideoProps, file: string) => void (written.push(file), log.push('captions')) };
  const [ledger, fingerprint] = [new InMemoryLedger(log), new FakeFingerprint()];
  const dependencies = { build: new BuildTimeline({ store, music }), renderer, captions, ledger, music, fingerprint };
  const useCase = (version = options.version ?? 'v1') => new RenderEpisode({ ...dependencies, version, ...(options.check ? { check: options.check } : {}) });
  const run = (target: EpisodeTarget, chosen: Project = project(), job: Readonly<{ force?: boolean; version?: string }> = {}) =>
    useCase(job.version).run(FOLDER, chosen, { target, ...(job.force ? { force: true } : {}) });
  return { renderer, written, ledger, fingerprint, run, useCase };
}

test('part 2 renders once as a 9:16 cut with its own files, then is skipped while nothing changes', async () => {
  const { renderer, written, run } = rig();
  const files = await run({ part: 2 });
  assert.deepEqual(files, { video: `${FOLDER}/output/video-part-2.mp4`, captions: `${FOLDER}/output/captions-part-2.srt`, skipped: false });
  assert.deepEqual(renderer.outputs, [files.video]);
  assert.deepEqual(written, [files.captions]);
  const props = renderer.rendered[0]!;
  assert.deepEqual([props.width, props.height, props.cut?.intro.text], [1080, 1920, 'Parte 2']);
  assert.deepEqual(props.segments.map((segment) => segment.lineId), ['5', '6']);
  assert.equal(props.cut?.outro.kind, 'end', 'the last part of an episode with a closing points to the full episode');
  assert.ok(props.music && props.music.length > 0, 'the cut plays the episode bed from its own start');
  const again = await run({ part: 2 });
  assert.equal(again.skipped, true);
  assert.equal(renderer.calls, 1);
});

test('changing a line of part 1 re-renders part 1 only: part 2 stays skipped', async () => {
  const { renderer, run } = rig();
  await run({ part: 1 });
  await run({ part: 2 });
  const edited = project({ '3': 'Outra fala' });
  assert.equal((await run({ part: 2 }, edited)).skipped, true);
  assert.equal((await run({ part: 1 }, edited)).skipped, false);
  assert.deepEqual(renderer.outputs.map((output) => output.split('/').at(-1)), ['video-part-1.mp4', 'video-part-2.mp4', 'video-part-1.mp4']);
  assert.equal(renderer.rendered[0]!.cut?.outro.kind, 'call');
});

test('the full episode renders 16:9 as it is, without cut cards, to its own files', async () => {
  const { renderer, run } = rig();
  const files = await run({ full: true });
  assert.deepEqual(files, { video: `${FOLDER}/output/video-episode.mp4`, captions: `${FOLDER}/output/captions-episode.srt`, skipped: false });
  const props = renderer.rendered[0]!;
  assert.deepEqual([props.width, props.height, 'cut' in props], [1920, 1080, false]);
  assert.equal(props.segments.length, IDS.length);
  assert.equal((await run({ full: true })).skipped, true);
});

test('the full episode is refused while a block is missing, naming the missing blocks in pt-BR', async () => {
  const { renderer, run } = rig();
  const partial = project({}, { ...EPISODE, blocks: { hook: EPISODE.blocks!.hook! } });
  await assert.rejects(run({ full: true }, partial), (error: unknown) => error instanceof DomainError && error.message === 'faltam blocos para a versão completa: abertura, fecho');
  assert.equal(renderer.calls, 0);
});

test('a project without an episode is refused', async () => {
  const { run } = rig();
  await assert.rejects(run({ part: 1 }, project({}, null)), { message: 'este projeto não é um episódio (falta o episode.json)' });
});

test('the check runs on the project in the target aspect first: an error throws CheckFailed and nothing renders', async () => {
  const aspects: string[] = [];
  const failing: Checker = { run: (seen) => (aspects.push(`${seen.aspect().width()}x${seen.aspect().height()}`), { errors: [{ line: '', message: 'falha' }], warnings: [] }) };
  const { renderer, written, ledger, run } = rig({ check: failing });
  await assert.rejects(run({ part: 1 }), CheckFailed);
  await assert.rejects(run({ full: true }), CheckFailed);
  assert.deepEqual(aspects, ['1080x1920', '1920x1080']);
  assert.deepEqual([renderer.calls, written, ledger.hashes.size], [0, [], 0]);
});

test('the progress reaches the caller', async () => {
  const { useCase } = rig();
  const fractions: number[] = [];
  await useCase().run(FOLDER, project(), { target: { part: 1 }, onProgress: (fraction) => fractions.push(fraction) });
  assert.deepEqual(fractions, [0.5, 1]);
});

test('a media file edited in place (same path, new content) re-renders the output', async () => {
  const { renderer, fingerprint, run } = rig();
  await run({ part: 2 });
  assert.equal((await run({ part: 2 })).skipped, true);
  fingerprint.value = 'media-2';
  assert.equal((await run({ part: 2 })).skipped, false);
  assert.equal(renderer.calls, 2);
  assert.deepEqual(fingerprint.asked.map(({ folder }) => folder), [FOLDER, FOLDER, FOLDER]);
  assert.deepEqual(fingerprint.asked[0]!.props, renderer.rendered[0], 'the fingerprint covers the files of the very props rendered');
});

test('a new renderer version re-renders the output', async () => {
  const { renderer, run } = rig();
  await run({ full: true }, project(), { version: 'v1' });
  assert.equal((await run({ full: true }, project(), { version: 'v1' })).skipped, true);
  assert.equal((await run({ full: true }, project(), { version: 'v2' })).skipped, false);
  assert.equal(renderer.calls, 2);
});

test('force renders even when the output is current', async () => {
  const { renderer, run } = rig();
  await run({ part: 1 });
  assert.equal((await run({ part: 1 }, project(), { force: true })).skipped, false);
  assert.equal(renderer.calls, 2);
});

test('the ledger records the output as soon as its video is written, before the captions', async () => {
  const log: string[] = [];
  const { run } = rig({ log });
  await run({ part: 1 });
  assert.deepEqual(log, ['render', 'record', 'captions']);
});
