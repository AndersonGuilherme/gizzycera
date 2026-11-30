import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ProjectFiles } from '../../../src/application/ports/ProjectFolder.ts';
import { DiskProjectFolder } from '../../../src/infrastructure/disk/DiskProjectFolder.ts';

const FILES: ProjectFiles = {
  idea: { format: 'story', aspect: '9:16', targetSeconds: 30, theme: 'T', audience: 'A', tone: 'B', language: 'pt-BR' },
  project: { version: 2, title: 'T' },
  script: { chapters: ['A'], lines: [] },
  cast: [{ id: 'bia', name: 'Bia' }],
};

const folder = new DiskProjectFolder();
const exists = (path: string) => access(path).then(() => true, () => false);

test('save writes idea.json, project.json, script.json and cast/<id>.json, creating the folder', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-folder-'));
  try {
    const target = join(parent, 'novo');
    await folder.save(target, FILES);
    assert.deepEqual(JSON.parse(await readFile(join(target, 'cast', 'bia.json'), 'utf8')), FILES.cast[0]);
    assert.deepEqual(await folder.readIdea(target), FILES.idea);
    assert.deepEqual(JSON.parse(await readFile(join(target, 'script.json'), 'utf8')), FILES.script);
    assert.equal(await folder.storedVoice(target), undefined, 'a project.json without voice');
    await writeFile(join(target, 'project.json'), JSON.stringify({ voice: { provider: 'fish' } }));
    assert.deepEqual(await folder.storedVoice(target), { provider: 'fish' });
    await writeFile(join(target, 'project.json'), '{ quebrado');
    assert.equal(await folder.storedVoice(target), undefined);
    assert.deepEqual(await folder.storedSettings(target), {}, 'a broken project.json keeps nothing');
    await writeFile(join(target, 'project.json'), JSON.stringify({ audience: 'kids', motion: 'gentle' }));
    assert.deepEqual(await folder.storedSettings(target), { audience: 'kids', motion: 'gentle' });
    await writeFile(join(target, 'project.json'), JSON.stringify({ audience: 'teens', motion: 'wild' }));
    assert.deepEqual(await folder.storedSettings(target), {}, 'an unknown audience or motion is not kept');
    await writeFile(join(target, 'project.json'), JSON.stringify({ music: { track: 'sunny-day' } }));
    assert.deepEqual(await folder.storedSettings(target), { music: { track: 'sunny-day' } }, 'the music choice is kept');
    await writeFile(join(target, 'project.json'), JSON.stringify({ music: false }));
    assert.deepEqual(await folder.storedSettings(target), { music: false }, 'no music is a choice too');
    await writeFile(join(target, 'project.json'), JSON.stringify({ music: { track: 3, volume: 'loud' } }));
    assert.deepEqual(await folder.storedSettings(target), {}, 'a broken music choice is not kept');
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('a draft is staged in a scratch folder that is removed afterwards, even when the use fails', async () => {
  let staged = '';
  const ids = await folder.staged(FILES, async (path) => {
    staged = path;
    return JSON.parse(await readFile(join(path, 'project.json'), 'utf8')).title;
  });
  assert.equal(ids, 'T');
  assert.equal(await exists(staged), false);
  await assert.rejects(folder.staged(FILES, async (path) => { staged = path; throw new Error('falhou'); }), /falhou/);
  assert.equal(await exists(staged), false);
});

test('reading the idea of a folder without one, or with broken JSON, is a readable error', async () => {
  const empty = await mkdtemp(join(tmpdir(), 'gizzy-folder-'));
  try {
    await assert.rejects(folder.readIdea(empty), { message: `${join(empty, 'idea.json')}: arquivo não encontrado` });
    await writeFile(join(empty, 'idea.json'), '{ nada');
    await assert.rejects(folder.readIdea(empty), { message: /idea\.json: JSON inválido/ });
  } finally {
    await rm(empty, { recursive: true, force: true });
  }
});

test('a cast id that is not a valid character id is refused before anything is written (no path escapes)', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-folder-'));
  try {
    const target = join(parent, 'novo');
    const escaping = { ...FILES, cast: [{ id: '../../fora', name: 'Fora' }] };
    await assert.rejects(folder.save(target, escaping), { name: 'DomainError', message: /id de personagem "\.\.\/\.\.\/fora" inválido/ });
    await assert.rejects(folder.staged(escaping, async () => 'nunca'), { name: 'DomainError' });
    assert.equal(await exists(target), false);
    assert.equal(await exists(join(parent, 'fora.json')), false);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('a failed draft goes beside the folder: the JSON answer indented, or the text as it came, and the problems', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-folder-'));
  try {
    const target = join(parent, 'projeto');
    const path = await folder.keepFailed(`${target}/`, { answer: '{"a":1}', problems: ['p1', 'p2'] });
    assert.equal(path, `${target}.draft`);
    assert.equal(await readFile(join(path, 'answer.json'), 'utf8'), '{\n  "a": 1\n}\n');
    assert.equal(await readFile(join(path, 'problems.txt'), 'utf8'), 'p1\np2\n');
    const second = await folder.keepFailed(target, { answer: 'não é JSON', problems: ['p'] });
    assert.equal(second, `${target}-2.draft`, 'a later draft never overwrites an earlier one');
    assert.equal(await readFile(join(second, 'answer.txt'), 'utf8'), 'não é JSON');
    assert.equal(await readFile(join(path, 'answer.json'), 'utf8'), '{\n  "a": 1\n}\n', 'the earlier draft is kept');
    assert.equal(await folder.keepFailed(target, { answer: '{}', problems: [] }), `${target}-3.draft`);
    assert.equal(await exists(target), false, 'the project folder is never created');
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('storedProject reads project.json, its cast files and idea.json when there is one; a missing project is readable', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-folder-'));
  try {
    const target = join(parent, 'feito');
    await folder.save(target, { ...FILES, project: { version: 2, title: 'T', cast: ['bia'] } });
    assert.deepEqual(await folder.storedProject(target), { idea: FILES.idea, project: { version: 2, title: 'T', cast: ['bia'] }, cast: FILES.cast });
    await rm(join(target, 'idea.json'));
    assert.equal((await folder.storedProject(target)).idea, undefined, 'a project written by hand may have no idea.json');
    await assert.rejects(folder.storedProject(join(parent, 'nada')), /nada\/project\.json: arquivo não encontrado/);
    await writeFile(join(target, 'idea.json'), '{ quebrado');
    await assert.rejects(folder.storedProject(target), /idea\.json: JSON inválido/, 'only a missing idea.json means "no idea"');
    await rm(join(target, 'idea.json'));
    await writeFile(join(target, 'project.json'), JSON.stringify({ title: 'sem elenco' }));
    assert.deepEqual((await folder.storedProject(target)).cast, []);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('storedProject never reads a cast file that a link takes out of the project folder', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-folder-'));
  try {
    const target = join(parent, 'feito');
    await folder.save(target, { ...FILES, project: { version: 2, title: 'T', cast: ['bia'] } });
    await writeFile(join(parent, 'segredo.json'), JSON.stringify({ id: 'bia', name: 'segredo' }));
    await rm(join(target, 'cast', 'bia.json'));
    await symlink(join(parent, 'segredo.json'), join(target, 'cast', 'bia.json'));
    await assert.rejects(folder.storedProject(target), /cast\/bia\.json leva para fora da pasta do projeto/);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('a draft without an idea is staged without idea.json', async () => {
  const written = await folder.staged({ ...FILES, idea: undefined }, async (path) => exists(join(path, 'idea.json')));
  assert.equal(written, false);
});

test('save writes episode.json only when the files have an episode, and storedProject reads it back', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-folder-'));
  try {
    const target = join(parent, 'episodio');
    const project = { version: 2, title: 'T', cast: ['bia'] };
    await folder.save(target, { ...FILES, project });
    assert.equal(await exists(join(target, 'episode.json')), false);
    assert.equal('episode' in (await folder.storedProject(target)), false, 'no episode: no new key');
    const episode = { version: 1 as const, mode: 'following' as const, parts: [{ id: 'part-1', from: '01', to: '03', status: 'draft' as const }] };
    await folder.save(target, { ...FILES, project, episode });
    assert.deepEqual(JSON.parse(await readFile(join(target, 'episode.json'), 'utf8')), episode);
    assert.deepEqual((await folder.storedProject(target)).episode, episode);
    assert.deepEqual(await folder.storedEpisode(target), episode);
    await writeFile(join(target, 'episode.json'), '{ quebrado');
    await assert.rejects(folder.storedProject(target), /episode\.json: JSON inválido/);
    assert.equal(await folder.storedEpisode(target), undefined, 'a broken one keeps nothing');
    assert.equal(await folder.storedEpisode(join(parent, 'nada')), undefined, 'a missing one keeps nothing');
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});
