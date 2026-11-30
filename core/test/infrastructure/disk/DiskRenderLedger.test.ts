import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DiskRenderLedger } from '../../../src/infrastructure/disk/DiskRenderLedger.ts';

const root = await mkdtemp(join(tmpdir(), 'gizzy-renders-'));
after(() => rm(root, { recursive: true, force: true }));

async function project(name: string): Promise<string> {
  const folder = join(root, name);
  await mkdir(folder);
  return folder;
}

const video = async (folder: string, variant: string) => {
  await writeFile(join(folder, 'output', `video-${variant}.mp4`), 'mp4');
  await writeFile(join(folder, 'output', `captions-${variant}.srt`), 'srt');
};

test('nothing recorded: not current', async () => {
  assert.equal(await new DiskRenderLedger().current(await project('empty'), { variant: 'part-1', hash: 'a' }), false);
});

test('records each variant in output/episode-renders.json; current when the hash matches and the video exists', async () => {
  const folder = await project('both');
  const ledger = new DiskRenderLedger();
  await ledger.record(folder, { variant: 'part-1', hash: 'a' });
  await ledger.record(folder, { variant: 'episode', hash: 'b' });
  assert.deepEqual(JSON.parse(await readFile(join(folder, 'output', 'episode-renders.json'), 'utf8')), { 'part-1': 'a', episode: 'b' });
  await video(folder, 'part-1');
  assert.equal(await ledger.current(folder, { variant: 'part-1', hash: 'a' }), true);
  assert.equal(await ledger.current(folder, { variant: 'part-1', hash: 'other' }), false);
  assert.equal(await ledger.current(folder, { variant: 'episode', hash: 'b' }), false, 'its video is not there');
});

test('a re-record replaces the hash of that variant only', async () => {
  const folder = await project('again');
  const ledger = new DiskRenderLedger();
  await ledger.record(folder, { variant: 'part-1', hash: 'a' });
  await ledger.record(folder, { variant: 'part-2', hash: 'b' });
  await ledger.record(folder, { variant: 'part-1', hash: 'c' });
  assert.deepEqual(JSON.parse(await readFile(join(folder, 'output', 'episode-renders.json'), 'utf8')), { 'part-1': 'c', 'part-2': 'b' });
});

test('a broken ledger file counts as nothing recorded', async () => {
  const folder = await project('broken');
  await mkdir(join(folder, 'output'));
  await writeFile(join(folder, 'output', 'episode-renders.json'), '{ not json');
  await video(folder, 'part-1');
  const ledger = new DiskRenderLedger();
  assert.equal(await ledger.current(folder, { variant: 'part-1', hash: 'a' }), false);
  await ledger.record(folder, { variant: 'part-1', hash: 'a' });
  assert.equal(await ledger.current(folder, { variant: 'part-1', hash: 'a' }), true);
});

test('without its captions file the output is not current (the captions are written after the record)', async () => {
  const folder = await project('no-captions');
  const ledger = new DiskRenderLedger();
  await ledger.record(folder, { variant: 'part-1', hash: 'a' });
  await writeFile(join(folder, 'output', 'video-part-1.mp4'), 'mp4');
  assert.equal(await ledger.current(folder, { variant: 'part-1', hash: 'a' }), false);
});
