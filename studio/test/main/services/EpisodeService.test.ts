import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GizzyEpisodeCore } from '../../../src/main/adapters/video/GizzyEpisodeCore.ts';
import { EpisodeService } from '../../../src/main/services/EpisodeService.ts';
import { FolderQueue } from '../../../src/main/services/FolderQueue.ts';
import { grantsFor } from '../../doubles/fakes.ts';
import { MemoryMediaFiles } from '../../doubles/mediaFakes.ts';

const COUPON = resolve(fileURLToPath(new URL('../../../../core/examples/coupon-lesson/pt-BR', import.meta.url)));

// Hook and title before the parts, two parts that open a scene each, no closing yet.
const EPISODE = {
  version: 1,
  blocks: { hook: { from: '001', to: '001' }, title: { from: '002', to: '002' } },
  parts: [{ id: 'part-1', from: '003', to: '005', status: 'draft' }, { id: 'part-2', from: '006', to: '009', status: 'draft' }],
};

async function setup(episode: unknown = EPISODE) {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-episode-'));
  await cp(COUPON, folder, { recursive: true, filter: (source) => !source.includes(`${COUPON}/output`) });
  if (episode) await writeFile(join(folder, 'episode.json'), JSON.stringify(episode));
  const files = new MemoryMediaFiles();
  const service = new EpisodeService({ core: new GizzyEpisodeCore(), files, grants: grantsFor(folder), saves: new FolderQueue() });
  return { folder, files, service, done: () => rm(folder, { recursive: true, force: true }) };
}

test('a project without episode.json is no episode: read answers null', async () => {
  const { folder, service, done } = await setup(null);
  try {
    assert.equal(await service.read(folder), null);
  } finally {
    await done();
  }
});

test('read lists the parts (lines, seconds, draft) and which blocks the episode has', async () => {
  const { folder, service, done } = await setup();
  try {
    const document = (await service.read(folder))!;
    assert.equal(document.folder, folder);
    assert.deepEqual(document.parts.map(({ number, from, to, lines, status, changed }) => [number, from, to, lines, status, changed]), [[1, '003', '005', 3, 'draft', false], [2, '006', '009', 4, 'draft', false]]);
    assert.ok(document.parts.every(({ seconds, measured }) => seconds > 0 && measured));
    assert.deepEqual(document.blocks, { hook: true, title: true, closing: false });
    assert.deepEqual(document.rendered, []);
  } finally {
    await done();
  }
});

test('publish marks a part published; read shows it, and a change to one of its lines flags that part only', async () => {
  const { folder, service, done } = await setup();
  try {
    const published = await service.publish(folder, 1);
    assert.deepEqual(published.parts.map(({ status, changed }) => [status, changed]), [['published', false], ['draft', false]]);
    assert.equal((await service.read(folder))?.parts[0]?.status, 'published');
    const script = JSON.parse(await readFile(join(folder, 'script.json'), 'utf8'));
    script.lines.find((line: { id: string }) => line.id === '004').text = 'Outra fala no lugar.';
    await writeFile(join(folder, 'script.json'), JSON.stringify(script));
    assert.deepEqual((await service.read(folder))?.parts.map(({ changed }) => changed), [true, false]);
  } finally {
    await done();
  }
});

test("save writes a valid episode and refuses an overlapping one with core's message (episode.json unchanged)", async () => {
  const { folder, service, done } = await setup();
  try {
    const closing = { ...EPISODE, blocks: { ...EPISODE.blocks, closing: { from: '010', to: '010' } } };
    assert.equal(await service.save(folder, closing), true);
    assert.deepEqual((await service.read(folder))?.blocks, { hook: true, title: true, closing: true });
    const overlapping = { ...EPISODE, parts: [EPISODE.parts[0], { id: 'part-2', from: '005', to: '009', status: 'draft' }] };
    await assert.rejects(service.save(folder, overlapping), { code: 'invalid-request', message: 'as partes "part-1" e "part-2" se sobrepõem' });
    await assert.rejects(service.save(folder, { version: 2, parts: [] }), { code: 'invalid-request' });
    assert.deepEqual(JSON.parse(await readFile(join(folder, 'episode.json'), 'utf8')), closing);
  } finally {
    await done();
  }
});

test('the rendered parts and full episode are listed with a URL the window can play', async () => {
  const { folder, files, service, done } = await setup();
  try {
    await files.write(folder, 'output/video-part-2.mp4', new Uint8Array([1]));
    await files.write(folder, 'output/video-episode.mp4', new Uint8Array([1]));
    const rendered = (await service.read(folder))?.rendered ?? [];
    assert.deepEqual(rendered.map(({ cut }) => cut), [2, 'full']);
    assert.match(rendered[0]?.url ?? '', /^gizzy-media:\/\/file\/.*video-part-2\.mp4\?v=\d+$/);
  } finally {
    await done();
  }
});

test('a folder the person did not give is refused', async () => {
  const { service, done } = await setup();
  try {
    await assert.rejects(service.read('/etc'), { code: 'invalid-request' });
    await assert.rejects(service.publish('/etc', 1), { code: 'invalid-request' });
  } finally {
    await done();
  }
});

test('an episode.json gone right after the publish is a readable failure, not a null document', async () => {
  const { folder, service, done } = await setup();
  try {
    const { rm: remove } = await import('node:fs/promises');
    const core = new GizzyEpisodeCore();
    const vanishing = new EpisodeService({
      core: { ...core, facts: core.facts.bind(core), outputFiles: core.outputFiles.bind(core), save: core.save.bind(core), publish: async (path, part) => (await core.publish(path, part), await remove(join(path, 'episode.json'))) },
      files: new MemoryMediaFiles(), grants: grantsFor(folder), saves: new FolderQueue(),
    });
    await assert.rejects(vanishing.publish(folder, 1), { code: 'invalid-project', message: 'O episode.json deste projeto sumiu.' });
    assert.equal(await service.read(folder), null);
  } finally {
    await done();
  }
});
