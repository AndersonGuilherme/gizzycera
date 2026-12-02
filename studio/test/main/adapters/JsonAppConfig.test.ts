import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JsonAppConfig } from '../../../src/main/adapters/JsonAppConfig.ts';

const CONFIG = { language: 'en', projectsFolder: '/p', providers: { text: 'gemini', image: 'fal', voice: 'fish' }, firstRunDone: true, toursSeen: ['script'], setupStep: 3, aiUse: { text: true, image: false, voice: true } } as const;

test('no file is the first run; a written config reads back; the write leaves no draft behind', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const store = new JsonAppConfig(join(folder, 'userData', 'studio.json'));
    assert.equal(await store.read(), null);
    await store.write(CONFIG);
    assert.deepEqual(await store.read(), CONFIG);
    assert.deepEqual(await readdir(join(folder, 'userData')), ['studio.json']);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('a broken or foreign file reads as none (the wizard runs again), never as half a config', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const file = join(folder, 'studio.json');
    const store = new JsonAppConfig(file);
    await writeFile(file, '{ nope');
    assert.equal(await store.read(), null);
    await writeFile(file, JSON.stringify({ ...CONFIG, language: 'fr' }));
    assert.equal(await store.read(), null);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('a config written before the tours existed reads with no tour seen; an unknown tour is dropped', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const file = join(folder, 'studio.json');
    const store = new JsonAppConfig(file);
    const older = Object.fromEntries(Object.entries(CONFIG).filter(([key]) => key !== 'toursSeen'));
    await writeFile(file, JSON.stringify(older));
    assert.deepEqual(await store.read(), { ...older, toursSeen: [] });
    await writeFile(file, JSON.stringify({ ...CONFIG, toursSeen: ['script', 'nope'] }));
    assert.deepEqual((await store.read())?.toursSeen, ['script']);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('a broken tours field never throws the config away: it reads as no tour seen', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const file = join(folder, 'studio.json');
    await writeFile(file, JSON.stringify({ ...CONFIG, toursSeen: 42 }));
    assert.deepEqual(await new JsonAppConfig(file).read(), { ...CONFIG, toursSeen: [] });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('a saved Gemini voice choice loads', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const file = join(folder, 'studio.json');
    const config = { ...CONFIG, providers: { ...CONFIG.providers, voice: 'gemini' } };
    await writeFile(file, JSON.stringify(config));
    assert.deepEqual(await new JsonAppConfig(file).read(), config);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

// The Windows v0.1.0 studio.json of the bug report: the wizard was left halfway (firstRunDone false, no setupStep).
const LEFT_HALFWAY = { language: 'pt-BR', projectsFolder: 'C:\\Users\\ana\\Gizzycera\\projetos', providers: { text: 'gemini', image: 'openai', voice: 'qwen' }, firstRunDone: false, toursSeen: [] } as const;

test('a v0.1.0 config with no setup step reads whole, at step 0; a broken step reads as 0, never throwing the config away', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const file = join(folder, 'studio.json');
    await writeFile(file, JSON.stringify(LEFT_HALFWAY));
    assert.deepEqual(await new JsonAppConfig(file).read(), { ...LEFT_HALFWAY, setupStep: 0, aiUse: { text: true, image: true, voice: true } });
    await writeFile(file, JSON.stringify({ ...LEFT_HALFWAY, setupStep: -2 }));
    assert.equal((await new JsonAppConfig(file).read())?.setupStep, 0);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('the setup step survives a restart (a new store on the same file)', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const file = join(folder, 'userData', 'studio.json');
    await new JsonAppConfig(file).write({ ...LEFT_HALFWAY, setupStep: 4, aiUse: { text: true, image: true, voice: true } });
    assert.equal((await new JsonAppConfig(file).read())?.setupStep, 4);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('"no AI" for a task is kept; a config written before the switches reads with every AI on (as it behaved)', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-app-'));
  try {
    const file = join(folder, 'studio.json');
    const store = new JsonAppConfig(file);
    const none = { ...CONFIG, aiUse: { text: false, image: false, voice: false } };
    await store.write(none);
    assert.deepEqual((await store.read())?.aiUse, { text: false, image: false, voice: false });
    const older = Object.fromEntries(Object.entries(CONFIG).filter(([key]) => key !== 'aiUse'));
    await writeFile(file, JSON.stringify(older));
    assert.deepEqual((await store.read())?.aiUse, { text: true, image: true, voice: true });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
