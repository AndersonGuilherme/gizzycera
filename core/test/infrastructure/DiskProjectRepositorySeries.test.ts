import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, symlink, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ProjectError } from '../../src/application/ports/ProjectError.ts';
import { DiskProjectRepository } from '../../src/infrastructure/disk/DiskProjectRepository.ts';
import { FakeRigCatalog } from '../doubles/FakeRigCatalog.ts';
import { RigCatalogFromRegistry } from '../../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../../src/presentation/rigs/rigRegistry.ts';

const FIXTURE = fileURLToPath(new URL('../fixtures/minimal-project', import.meta.url));
const EXAMPLE = fileURLToPath(new URL('../../examples/sneeze-kite/pt-BR', import.meta.url));
const roots: string[] = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));
const repository = () => new DiskProjectRepository({ catalog: new FakeRigCatalog() });

async function projectWith(series?: string, seriesFile?: unknown): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'gizzy-series-'));
  roots.push(root);
  const folder = join(root, 'ep');
  await mkdir(folder);
  await cp(FIXTURE, folder, { recursive: true });
  const cast = JSON.parse(await readFile(join(folder, 'cast/ana.json'), 'utf8')) as object;
  await writeFile(join(folder, 'cast/ana.json'), JSON.stringify({ ...cast, rig: 'test', parameters: { skin: '#f0c8a0' } }));
  const project = JSON.parse(await readFile(join(folder, 'project.json'), 'utf8')) as object;
  await writeFile(join(folder, 'project.json'), JSON.stringify(series ? { ...project, series } : project));
  if (seriesFile !== undefined) await writeFile(join(root, 'series.pt-BR.json'), JSON.stringify(seriesFile));
  return folder;
}

test('loads the series and takes its audience', async () => {
  const folder = await projectWith('../series.pt-BR.json', { version: 1, name: 'Fofo e a Turma', audience: 'kids' });
  const project = await repository().load(folder);
  assert.equal(project.series()?.name(), 'Fofo e a Turma');
  assert.equal(project.audience(), 'kids');
});

test('a project without series has none', async () => {
  const project = await repository().load(await projectWith());
  assert.equal(project.series(), undefined);
  assert.equal(project.audience(), undefined);
});

test('a missing series file is a problem naming its path', async () => {
  const folder = await projectWith('../series.pt-BR.json');
  const error = await repository().load(folder).then(() => assert.fail('expected ProjectError'), (caught: unknown) => caught);
  assert.ok(error instanceof ProjectError);
  assert.equal(error.problems[0]?.file, '../series.pt-BR.json');
  assert.match(error.problems[0]?.message ?? '', /arquivo não encontrado/);
});

test('an invalid series file reports its problems under its path', async () => {
  const folder = await projectWith('../series.pt-BR.json', { version: 1, name: '' });
  const error = await repository().load(folder).then(() => assert.fail('expected ProjectError'), (caught: unknown) => caught);
  assert.ok(error instanceof ProjectError);
  assert.equal(error.problems[0]?.file, '../series.pt-BR.json');
  assert.equal(error.problems[0]?.path, 'name');
});

test('the Fofo example loads its series and keeps its own audience, pacing and music', async () => {
  const project = await new DiskProjectRepository({ catalog: new RigCatalogFromRegistry(rigRegistry) }).load(EXAMPLE);
  assert.equal(project.series()?.name(), 'Fofo e a Turma');
  assert.deepEqual(project.series()?.gauges().map(({ id }) => id), ['vento', 'pipas']);
  assert.equal(project.audience(), 'kids');
  assert.equal(project.pacing(), 'lively');
  assert.deepEqual(project.music(), { track: 'hopping-chick' });
});

test('a series symlink that leaves the project parent is refused without reading it', async () => {
  const folder = await projectWith('series.json');
  const outside = await mkdtemp(join(tmpdir(), 'gizzy-outside-'));
  roots.push(outside);
  await writeFile(join(outside, 'secret.json'), JSON.stringify({ version: 1, name: 'SEGREDO-FORA' }));
  await symlink(join(outside, 'secret.json'), join(folder, 'series.json'));
  const error = await repository().load(folder).then(() => assert.fail('expected ProjectError'), (caught: unknown) => caught);
  assert.ok(error instanceof ProjectError);
  assert.equal(error.problems[0]?.file, 'series.json');
  assert.match(error.problems[0]?.message ?? '', /leva para fora da pasta do projeto/);
  assert.doesNotMatch(JSON.stringify(error.problems), /SEGREDO-FORA/);
});

test('a series symlink inside the project parent is read', async () => {
  const folder = await projectWith('series.json');
  await writeFile(join(folder, '..', 'real.json'), JSON.stringify({ version: 1, name: 'Dentro' }));
  await symlink(join(folder, '..', 'real.json'), join(folder, 'series.json'));
  assert.equal((await repository().load(folder)).series()?.name(), 'Dentro');
});
