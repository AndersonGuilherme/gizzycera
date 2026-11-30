import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ProjectError } from '../../src/application/ports/ProjectError.ts';
import { DiskProjectRepository } from '../../src/infrastructure/disk/DiskProjectRepository.ts';
import { FakeRigCatalog } from '../doubles/FakeRigCatalog.ts';

const FIXTURE = fileURLToPath(new URL('../fixtures/minimal-project', import.meta.url));
const folders: string[] = [];
after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

async function folderWith(episode?: unknown): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-episode-'));
  folders.push(folder);
  await cp(FIXTURE, folder, { recursive: true });
  const cast = JSON.parse(await readFile(join(folder, 'cast/ana.json'), 'utf8')) as object;
  await writeFile(join(folder, 'cast/ana.json'), JSON.stringify({ ...cast, rig: 'test', parameters: { skin: '#f0c8a0' } }));
  if (episode !== undefined) await writeFile(join(folder, 'episode.json'), JSON.stringify(episode));
  return folder;
}
const load = async (episode?: unknown) => new DiskProjectRepository({ catalog: new FakeRigCatalog() }).load(await folderWith(episode));
const part = (id: string, from: string, to: string) => ({ id, from, to, status: 'draft' });

test('without episode.json there is no episode', async () => {
  assert.equal((await load()).episode(), undefined);
});

test('loads a valid episode', async () => {
  const project = await load({ version: 1, parts: [part('p1', '1', '2')] });
  assert.equal(project.episode()?.partOf('2')?.id, 'p1');
});

test('an overlap is a problem of episode.json', async () => {
  const error = await load({ version: 1, parts: [part('p1', '1', '2'), part('p2', '2', '2')] }).then(
    () => assert.fail('expected ProjectError'),
    (caught: unknown) => caught,
  );
  assert.ok(error instanceof ProjectError);
  const [problem] = error.problems;
  assert.equal(problem?.file, 'episode.json');
  assert.match(problem?.message ?? '', /as partes "p1" e "p2" se sobrepõem/);
});
