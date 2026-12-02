import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckProject } from '../../src/application/use-cases/CheckProject.ts';
import { GenerateScript } from '../../src/application/use-cases/script/GenerateScript.ts';
import { ReviseScript } from '../../src/application/use-cases/script/ReviseScript.ts';
import { CAPTION_LAYOUTS } from '../../src/domain/caption/captionLayouts.ts';
import { Idea } from '../../src/domain/idea/Idea.ts';
import { ScriptRevision } from '../../src/domain/idea/ScriptRevision.ts';
import { createLayoutRegistry } from '../../src/domain/layout/defaultLayoutRegistry.ts';
import { DiskScriptMaterials } from '../../src/infrastructure/ai/script/DiskScriptMaterials.ts';
import { DiskProjectFolder } from '../../src/infrastructure/disk/DiskProjectFolder.ts';
import { DiskProjectRepository } from '../../src/infrastructure/disk/DiskProjectRepository.ts';
import { RigCatalogFromRegistry } from '../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../src/presentation/rigs/rigRegistry.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { FakeSceneLibrary } from '../doubles/FakeSceneLibrary.ts';
import { FakeTextProvider } from '../doubles/FakeTextProvider.ts';

// A revision of a series project: its draft is checked in a scratch folder, where `../series/<name>.json` must still be found.
const CORE = fileURLToPath(new URL('../../', import.meta.url));
const CAST_FOLDERS = ['presets/present', 'presets/past', 'presets/future', 'presets/creatures', 'example'].map((folder) => join(CORE, 'casts', folder));
const materials = new DiskScriptMaterials({ formats: join(CORE, 'formats'), casts: CAST_FOLDERS, scenes: join(CORE, 'presets', 'scenes') });
const rigs = new RigCatalogFromRegistry(rigRegistry);
const repository = new DiskProjectRepository({ catalog: rigs });
const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new FakeSceneLibrary() });
const folders = new DiskProjectFolder();

const IDEA = JSON.parse(readFileSync(join(CORE, 'test/fixtures/ai/story-idea.json'), 'utf8'));
const VALID = JSON.parse(readFileSync(join(CORE, 'test/fixtures/ai/story-answer.json'), 'utf8'));
const SERIES = { version: 1, name: 'Fofo e a Turma', audience: 'kids', look: { background: '#2a9d8f', accent: '#ffd166', text: '#ffffff', emblem: 'kite' } };
const SERIES_PATH = '../series/fofo-e-a-turma.json';
const NEW_LINE = { id: 'qualquer', chapter: 2, speaker: 'bia', text: 'E o meu pediu férias!' };

async function withSeriesProject(use: (folder: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-revise-series-'));
  try {
    await mkdir(join(parent, 'series'));
    await writeFile(join(parent, 'series', 'fofo-e-a-turma.json'), JSON.stringify(SERIES));
    const folder = join(parent, 'projeto');
    const generate = new GenerateScript({ text: new FakeTextProvider([VALID]), materials, rigs, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: folders, repository, check });
    await generate.run(Idea.fromJson(IDEA), { folder, series: SERIES_PATH });
    await use(folder);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

test('a series project is revised: the draft is checked with its series file, as the project itself is', async () => {
  await withSeriesProject(async (folder) => {
    assert.equal(JSON.parse(await readFile(join(folder, 'project.json'), 'utf8')).series, SERIES_PATH);
    const revise = new ReviseScript({ text: new FakeTextProvider([{ lines: [NEW_LINE] }]), materials, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: folders, repository, check });
    const result = await revise.run(ScriptRevision.fromJson({ kind: 'continue', count: 1 }), { folder, script: VALID.script });
    assert.equal(result.repairs, 0);
    assert.equal(result.script.lines.at(-1)!.text, 'E o meu pediu férias!');
  });
});

test('the stored project carries its series file; the scratch folder has it where project.json points', async () => {
  await withSeriesProject(async (folder) => {
    const stored = await folders.storedProject(folder);
    assert.deepEqual(stored.series, SERIES);
    const files = { project: stored.project, cast: stored.cast, script: VALID.script, series: stored.series };
    const seen = await folders.staged(files, async (scratch) => JSON.parse(await readFile(join(scratch, SERIES_PATH), 'utf8')));
    assert.deepEqual(seen, SERIES);
  });
});

test('a series file that is missing or outside the projects folder is not carried (the load then names it)', async () => {
  await withSeriesProject(async (folder) => {
    await rm(join(folder, '..', 'series'), { recursive: true });
    assert.equal((await folders.storedProject(folder)).series, undefined);
    const project = JSON.parse(await readFile(join(folder, 'project.json'), 'utf8'));
    await writeFile(join(folder, 'project.json'), JSON.stringify({ ...project, series: '../../fora.json' }));
    assert.equal((await folders.storedProject(folder)).series, undefined);
  });
});
