import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckProject } from '../../src/application/use-cases/CheckProject.ts';
import { GenerateScript } from '../../src/application/use-cases/script/GenerateScript.ts';
import { StartScript } from '../../src/application/use-cases/script/StartScript.ts';
import { CAPTION_LAYOUTS } from '../../src/domain/caption/captionLayouts.ts';
import { Idea } from '../../src/domain/idea/Idea.ts';
import { createLayoutRegistry } from '../../src/domain/layout/defaultLayoutRegistry.ts';
import { DiskScriptMaterials } from '../../src/infrastructure/ai/script/DiskScriptMaterials.ts';
import { DiskProjectFolder } from '../../src/infrastructure/disk/DiskProjectFolder.ts';
import { DiskProjectRepository } from '../../src/infrastructure/disk/DiskProjectRepository.ts';
import { RigCatalogFromRegistry } from '../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../src/presentation/rigs/rigRegistry.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { FakeSceneLibrary } from '../doubles/FakeSceneLibrary.ts';
import { FakeTextProvider } from '../doubles/FakeTextProvider.ts';

// A project of a series: project.json names the series file one folder up, and the episode the idea asks for.
const CORE = fileURLToPath(new URL('../../', import.meta.url));
const CAST_FOLDERS = ['presets/present', 'presets/past', 'presets/future', 'presets/creatures', 'example'].map((folder) => join(CORE, 'casts', folder));
const materials = new DiskScriptMaterials({ formats: join(CORE, 'formats'), casts: CAST_FOLDERS, scenes: join(CORE, 'presets', 'scenes') });
const rigs = new RigCatalogFromRegistry(rigRegistry);
const repository = new DiskProjectRepository({ catalog: rigs });
const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new FakeSceneLibrary() });
const start = new StartScript({ materials, folder: new DiskProjectFolder() });

const STORY = { format: 'story', aspect: '9:16', targetSeconds: 30, theme: 'E se os gatos falassem?', audience: 'jovens', tone: 'engraçado', language: 'pt-BR', cast: ['bia', 'caio'] };
const SERIES = { version: 1, name: 'Fofo e a Turma', audience: 'kids', look: { background: '#2a9d8f', accent: '#ffd166', text: '#ffffff', emblem: 'kite' } };
const SERIES_PATH = '../series/fofo-e-a-turma.json';
const VALID = JSON.parse(readFileSync(join(CORE, 'test/fixtures/ai/story-answer.json'), 'utf8'));

async function withSeries(use: (folder: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-series-start-'));
  try {
    await mkdir(join(parent, 'series'));
    await writeFile(join(parent, 'series', 'fofo-e-a-turma.json'), JSON.stringify(SERIES));
    await use(join(parent, 'projeto'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

const readJson = async (folder: string, file: string) => JSON.parse(await readFile(join(folder, file), 'utf8'));

test('a hand-written project of a series names the series in project.json and loads it', async () => {
  await withSeries(async (folder) => {
    await start.run(Idea.fromJson(STORY), { folder, series: SERIES_PATH });
    assert.equal((await readJson(folder, 'project.json')).series, SERIES_PATH);
    const project = await repository.load(folder);
    assert.equal(project.series()?.name(), 'Fofo e a Turma');
    assert.deepEqual(check.run(project).errors, []);
  });
});

test('a hand-written whole episode keeps its mode in idea.json and starts as one draft part, its blocks still to write', async () => {
  await withSeries(async (folder) => {
    await start.run(Idea.fromJson({ ...STORY, episode: { mode: 'whole' } }), { folder, series: SERIES_PATH });
    assert.deepEqual((await readJson(folder, 'idea.json')).episode, { mode: 'whole' });
    assert.deepEqual(await readJson(folder, 'episode.json'), { version: 1, mode: 'whole', parts: [{ id: 'part-1', from: '01', to: '01', status: 'draft' }] });
    assert.deepEqual(check.run(await repository.load(folder)).errors, []);
  });
});

test('a hand-written project without a series or an episode gets no new key', async () => {
  await withSeries(async (folder) => {
    await start.run(Idea.fromJson(STORY), { folder });
    assert.equal('series' in (await readJson(folder, 'project.json')), false);
    await assert.rejects(readFile(join(folder, 'episode.json')));
  });
});

test('a generated project of a series: the draft is reviewed without it, the saved project.json names it', async () => {
  await withSeries(async (folder) => {
    const text = new FakeTextProvider([VALID]);
    const generate = new GenerateScript({ text, materials, rigs, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: new DiskProjectFolder(), repository, check });
    const result = await generate.run(Idea.fromJson(JSON.parse(readFileSync(join(CORE, 'test/fixtures/ai/story-idea.json'), 'utf8'))), { folder, series: SERIES_PATH });
    assert.equal(result.repairs, 0);
    assert.equal((await readJson(folder, 'project.json')).series, SERIES_PATH);
    assert.equal((await repository.load(folder)).series()?.name(), 'Fofo e a Turma');
  });
});
