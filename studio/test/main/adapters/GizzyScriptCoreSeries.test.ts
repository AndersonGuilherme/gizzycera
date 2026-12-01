import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projectRepository } from 'gizzycera-core/src/presentation/cli/composition.ts';
import { GizzyScriptCore } from '../../../src/main/adapters/GizzyScriptCore.ts';
import type { IdeaFields } from '../../../src/shared/projects.ts';

// A project of a series, with the real core and rehearsal mode's pretend text AI: the series file sits in the projects
// folder's `series/`, the project one folder down.
const core = new GizzyScriptCore({ rehearsal: true });
const IDEA: IdeaFields = { format: 'story', aspect: '9:16', targetSeconds: 60, theme: 'A pipa do Fofo', audience: 'crianças', tone: 'leve', language: 'pt-BR', cast: ['bia', 'caio'], viewers: 'kids', series: 'fofo-e-a-turma' };
const SERIES = { version: 1, name: 'Fofo e a Turma', audience: 'kids', look: { background: '#2a9d8f', accent: '#ffd166', text: '#ffffff', emblem: 'kite' } };

async function withProjects(use: (folder: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'gizzy-series-core-'));
  try {
    await mkdir(join(root, 'series'));
    await writeFile(join(root, 'series', 'fofo-e-a-turma.json'), JSON.stringify(SERIES));
    await use(join(root, 'a-pipa-do-fofo'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const readJson = async (folder: string, file: string) => JSON.parse(await readFile(join(folder, file), 'utf8'));
const job = (folder: string) => ({ folder, provider: 'anthropic' as const, signal: new AbortController().signal, onCall: () => undefined });

test('a project created with a series names it in project.json (never in idea.json) and loads it in core', async () => {
  await withProjects(async (folder) => {
    await core.start(IDEA, folder);
    assert.equal((await readJson(folder, 'project.json')).series, '../series/fofo-e-a-turma.json');
    assert.equal('series' in (await readJson(folder, 'idea.json')), false);
    assert.equal((await projectRepository().load(folder)).series()?.name(), 'Fofo e a Turma');
    assert.deepEqual((await core.validate(folder)).errors, []);
  });
});

test('a whole episode written by the rehearsal AI: idea.json keeps the mode, episode.json has the blocks and the parts', async () => {
  await withProjects(async (folder) => {
    await core.generate({ ...IDEA, episode: { mode: 'whole' } }, job(folder));
    assert.equal((await readJson(folder, 'project.json')).series, '../series/fofo-e-a-turma.json');
    assert.deepEqual((await readJson(folder, 'idea.json')).episode, { mode: 'whole' });
    const episode = await readJson(folder, 'episode.json');
    assert.equal(episode.mode, 'whole');
    assert.deepEqual(Object.keys(episode.blocks), ['hook', 'title', 'closing']);
    assert.ok(episode.parts.length >= 1);
    assert.deepEqual((await core.validate(folder)).errors, []);
  });
});

test('an episode part by part written by hand starts as one draft part', async () => {
  await withProjects(async (folder) => {
    await core.start({ ...IDEA, episode: { mode: 'following' } }, folder);
    assert.deepEqual(await readJson(folder, 'episode.json'), { version: 1, mode: 'following', parts: [{ id: 'part-1', from: '01', to: '01', status: 'draft' }] });
  });
});
