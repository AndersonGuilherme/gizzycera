import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckProject } from '../../src/application/use-cases/CheckProject.ts';
import { GenerateScript } from '../../src/application/use-cases/script/GenerateScript.ts';
import { ReviseScript } from '../../src/application/use-cases/script/ReviseScript.ts';
import { ScriptRevision } from '../../src/domain/idea/ScriptRevision.ts';
import { CAPTION_LAYOUTS } from '../../src/domain/caption/captionLayouts.ts';
import { Idea } from '../../src/domain/idea/Idea.ts';
import { createLayoutRegistry } from '../../src/domain/layout/defaultLayoutRegistry.ts';
import { DiskScriptMaterials } from '../../src/infrastructure/ai/script/DiskScriptMaterials.ts';
import { DiskProjectFolder } from '../../src/infrastructure/disk/DiskProjectFolder.ts';
import { DiskProjectRepository } from '../../src/infrastructure/disk/DiskProjectRepository.ts';
import { RigCatalogFromRegistry } from '../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../src/presentation/rigs/rigRegistry.ts';
import { FakeKnowledgeBase } from '../doubles/FakeKnowledgeBase.ts';
import { FakeMusicLibrary } from '../doubles/FakeMusicLibrary.ts';
import { FakeSceneLibrary } from '../doubles/FakeSceneLibrary.ts';
import { FakeTextProvider } from '../doubles/FakeTextProvider.ts';

const CORE = fileURLToPath(new URL('../../', import.meta.url));
const CAST_FOLDERS = ['presets/present', 'presets/past', 'presets/future', 'presets/creatures', 'example'].map((folder) => join(CORE, 'casts', folder));
const materials = new DiskScriptMaterials({ formats: join(CORE, 'formats'), casts: CAST_FOLDERS, scenes: join(CORE, 'presets', 'scenes') });
const rigs = new RigCatalogFromRegistry(rigRegistry);
const repository = new DiskProjectRepository({ catalog: rigs });
const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new FakeSceneLibrary() });
const FIXTURES = join(CORE, 'test/fixtures/ai');
const IDEA = JSON.parse(readFileSync(join(FIXTURES, 'story-idea.json'), 'utf8'));
const VALID = JSON.parse(readFileSync(join(FIXTURES, 'story-answer.json'), 'utf8'));

function generator(answers: readonly unknown[]) {
  const text = new FakeTextProvider(answers);
  const knowledge = new FakeKnowledgeBase();
  const generate = new GenerateScript({ text, materials, rigs, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: new DiskProjectFolder(), repository, check, knowledge });
  return { text, knowledge, generate };
}

async function withFolder(use: (folder: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-knowledge-script-'));
  try {
    await use(join(parent, 'projeto'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

test('the script prompt carries the knowledge base after the format guide, for the project\'s kind and series', async () => {
  await withFolder(async (folder) => {
    const { text, knowledge, generate } = generator([VALID]);
    await generate.run(Idea.fromJson(IDEA), { folder, audience: 'kids', series: '../serie.pt-BR.json' });
    assert.deepEqual(knowledge.places, [{ kind: 'kids', project: folder, series: '../serie.pt-BR.json' }]);
    const prompt = text.requests[0]!.prompt;
    assert.ok(prompt.indexOf('# Knowledge base') > prompt.indexOf('</format-guide>'));
    assert.ok(prompt.indexOf('# Knowledge base') < prompt.indexOf('# Answer'));
    assert.match(prompt, /- L001 \(alta\): Pausa curta entre falas\./);
    assert.match(prompt, /- \[auto\] Nenhuma reticência de efeito\?/);
  });
});

test('without an audience the story is for the general audience; a lesson idea is a course', async () => {
  await withFolder(async (folder) => {
    const { knowledge, generate } = generator([VALID]);
    await generate.estimate(Idea.fromJson(IDEA));
    await generate.estimate(Idea.fromJson({ ...IDEA, format: 'lesson' }));
    assert.deepEqual(knowledge.places.map(({ kind }) => kind), ['story', 'course']);
    void folder;
  });
});

test('with the self-review on, a second call checks the valid script against the checklist and lessons, with the measures', async () => {
  await withFolder(async (folder) => {
    const revised = structuredClone(VALID);
    revised.script.lines[0].text = 'Oi! Tudo bem?';
    const review = [{ item: 'ritmo-reticencias', status: 'ok', note: 'sem reticências' }, { item: 'L001', status: 'open', note: 'a pausa depende do projeto' }];
    const { text, generate } = generator([VALID, { ...revised, review }]);
    const result = await generate.run(Idea.fromJson(IDEA), { folder, review: true });
    assert.equal(text.requests.length, 2);
    const second = text.requests[1]!.prompt;
    assert.ok(second.startsWith(text.requests[0]!.prompt), 'the first prompt is resent whole (cached prefix)');
    assert.match(second, /# Self-review/);
    assert.match(second, /<previous-answer>/);
    assert.match(second, /Measured by the app/);
    assert.match(second, /sentence-length/);
    assert.equal(result.usage.calls, 2);
    assert.equal(result.review?.applied, true);
    assert.deepEqual(result.review?.items, review);
    assert.equal(JSON.parse(await readFile(join(folder, 'script.json'), 'utf8')).lines[0].text, 'Oi! Tudo bem?');
  });
});

test('a self-review answer that breaks the check is not used: the first valid script is saved and the problems reported', async () => {
  await withFolder(async (folder) => {
    const broken = structuredClone(VALID);
    broken.script.lines[1].speaker = 'zeca';
    const { generate } = generator([VALID, { ...broken, review: [] }]);
    const result = await generate.run(Idea.fromJson(IDEA), { folder, review: true });
    assert.equal(result.review?.applied, false);
    assert.ok(result.review!.problems.length > 0);
    assert.deepEqual(JSON.parse(await readFile(join(folder, 'script.json'), 'utf8')), VALID.script);
  });
});

test('the estimate with the self-review adds one call that resends the prompt and a whole answer', async () => {
  const { generate } = generator([VALID]);
  const without = await generate.estimate(Idea.fromJson(IDEA));
  const withReview = await generate.estimate(Idea.fromJson(IDEA), { review: true });
  assert.equal(withReview.firstCall.dollars(), without.firstCall.dollars());
  assert.ok(withReview.maximum.dollars()! > without.maximum.dollars()!);
});

test('a revision carries the knowledge base too, for the kind of the stored project', async () => {
  await withFolder(async (folder) => {
    const { generate } = generator([VALID]);
    await generate.run(Idea.fromJson(IDEA), { folder, audience: 'kids' });
    const text = new FakeTextProvider([{ lines: [{ id: 'x', chapter: 2, speaker: 'bia', text: 'E o meu pediu férias!' }] }]);
    const knowledge = new FakeKnowledgeBase();
    const revise = new ReviseScript({ text, materials, library: new FakeSceneLibrary(), music: new FakeMusicLibrary(), folder: new DiskProjectFolder(), repository, check, knowledge });
    await revise.run(ScriptRevision.fromJson({ kind: 'continue', count: 1 }), { folder, script: VALID.script });
    assert.deepEqual(knowledge.places.map(({ kind, project, series }) => [kind, project, series]), [['kids', folder, undefined]]);
    const prompt = text.requests[0]!.prompt;
    assert.ok(prompt.indexOf('# Knowledge base') > prompt.indexOf('</format-guide>'));
    assert.match(prompt, /- L001 \(alta\)/);
  });
});
