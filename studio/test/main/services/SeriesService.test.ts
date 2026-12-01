import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMBLEMS as CORE_EMBLEMS, GAUGE_KINDS as CORE_GAUGE_KINDS, DEFAULT_LOOK as CORE_LOOK } from 'gizzycera-core/src/domain/series/Series.ts';
import { EPISODE_MODES as CORE_MODES } from 'gizzycera-core/src/domain/episode/episodeTypes.ts';
import { DiskProjects } from '../../../src/main/adapters/DiskProjects.ts';
import { SeriesService } from '../../../src/main/services/SeriesService.ts';
import { DEFAULT_LOOK, EMBLEMS, EPISODE_MODES, GAUGE_KINDS, type SeriesJson } from '../../../src/shared/series.ts';

const FOFO: SeriesJson = { version: 1, name: 'Fofo e a Turma', audience: 'kids', cast: ['bia'], look: { background: '#2a9d8f', accent: '#ffd166', text: '#ffffff', emblem: 'kite' } };

async function withRoot(use: (root: string, service: SeriesService) => Promise<void>, root?: string | null): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-series-'));
  try {
    await use(parent, new SeriesService({ disk: new DiskProjects(), projectsFolder: async () => (root === null ? null : parent) }));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

const readJson = async (file: string) => JSON.parse(await readFile(file, 'utf8'));

test('the window mirrors core: the emblems, the gauge kinds, the default look and the episode modes', () => {
  assert.deepEqual([EMBLEMS, GAUGE_KINDS, DEFAULT_LOOK, EPISODE_MODES], [CORE_EMBLEMS, CORE_GAUGE_KINDS, CORE_LOOK, CORE_MODES]);
});

test('a new series is written as <projects>/series/<slug of its name>.json; another with the same name gets "-2"', async () => {
  await withRoot(async (root, service) => {
    assert.deepEqual(await service.save({ series: FOFO }), { id: 'fofo-e-a-turma', series: FOFO });
    assert.deepEqual(await readJson(join(root, 'series', 'fofo-e-a-turma.json')), FOFO);
    assert.equal((await service.save({ series: { ...FOFO, audience: 'general' } })).id, 'fofo-e-a-turma-2');
    assert.equal((await readJson(join(root, 'series', 'fofo-e-a-turma-2.json'))).audience, 'general');
  });
});

test('a series saved with its id is replaced in place', async () => {
  await withRoot(async (root, service) => {
    const { id } = await service.save({ series: FOFO });
    assert.deepEqual(await service.save({ id, series: { ...FOFO, name: 'Fofo e os Amigos' } }), { id, series: { ...FOFO, name: 'Fofo e os Amigos' } });
    assert.equal((await readJson(join(root, 'series', `${id}.json`))).name, 'Fofo e os Amigos');
    assert.equal((await service.list()).length, 1);
  });
});

test('an invalid series is refused with core\'s message and nothing is written', async () => {
  await withRoot(async (root, service) => {
    const gauge = (id: string) => ({ id, kind: 'counter' as const, label: id });
    const four = { ...FOFO, gauges: ['a', 'b', 'c', 'd'].map(gauge) };
    await assert.rejects(service.save({ series: four }), (error: Error & { code: string; details: string[] }) => {
      assert.equal(error.code, 'invalid-request');
      assert.match(error.message, /gauges: deve ser no máximo 3/);
      assert.deepEqual(error.details, ['gauges: deve ser no máximo 3']);
      return true;
    });
    await assert.rejects(readFile(join(root, 'series', 'fofo-e-a-turma.json')));
  });
});

test('the list is every valid series of the folder, by name; a broken file or a link out of the folder is left out', async () => {
  await withRoot(async (root, service) => {
    await service.save({ series: { ...FOFO, name: 'Zeca' } });
    await service.save({ series: FOFO });
    await writeFile(join(root, 'series', 'quebrada.json'), '{ nem json');
    await writeFile(join(root, 'series', 'notes.txt'), 'nada');
    const elsewhere = await mkdtemp(join(tmpdir(), 'gizzy-elsewhere-'));
    try {
      await writeFile(join(elsewhere, 'fora.json'), JSON.stringify({ ...FOFO, name: 'Aaa de fora' }));
      await symlink(join(elsewhere, 'fora.json'), join(root, 'series', 'fora.json'));
      assert.deepEqual((await service.list()).map(({ id, series }) => `${id}:${series.name}`), ['fofo-e-a-turma:Fofo e a Turma', 'zeca:Zeca']);
    } finally {
      await rm(elsewhere, { recursive: true, force: true });
    }
  });
});

test('without a series folder the list is empty; without a projects folder a save is refused', async () => {
  await withRoot(async (_root, service) => assert.deepEqual(await service.list(), []));
  await withRoot(async (_root, service) => {
    assert.deepEqual(await service.list(), []);
    await assert.rejects(service.save({ series: FOFO }), { code: 'invalid-request' });
  }, null);
});

test('a series folder that is a link out of the projects folder is never written through', async () => {
  await withRoot(async (root, service) => {
    const elsewhere = await mkdtemp(join(tmpdir(), 'gizzy-elsewhere-'));
    try {
      await symlink(elsewhere, join(root, 'series'));
      await assert.rejects(service.save({ series: FOFO }), { code: 'invalid-request' });
      await assert.rejects(readFile(join(elsewhere, 'fofo-e-a-turma.json')));
    } finally {
      await rm(elsewhere, { recursive: true, force: true });
    }
  });
  await withRoot(async (root, service) => {
    await mkdir(join(root, 'series'));
    assert.equal((await service.save({ series: FOFO })).id, 'fofo-e-a-turma');
  });
});
