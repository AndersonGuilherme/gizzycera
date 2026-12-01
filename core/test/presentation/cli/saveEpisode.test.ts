import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveEpisode } from '../../../src/presentation/cli/composition/episode.ts';

const COUPON = new URL('../../../examples/coupon-lesson/pt-BR', import.meta.url).pathname;
const TWO_PARTS = { version: 1, parts: [{ id: 'part-1', from: '003', to: '005', status: 'draft' }, { id: 'part-2', from: '006', to: '009', status: 'draft' }] };
const episodeOn = async (folder: string): Promise<unknown> => JSON.parse(await readFile(join(folder, 'episode.json'), 'utf8'));

async function withCoupon(use: (folder: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-save-episode-'));
  try {
    const folder = join(parent, 'cupom');
    await cp(COUPON, folder, { recursive: true, filter: (source) => !source.includes(`${COUPON}/output`) });
    await use(folder);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

test('an undo-like state: episode.json names lines the saved script lost; a valid episode still replaces it', async () => {
  await withCoupon(async (folder) => {
    const stale = { ...TWO_PARTS, parts: [...TWO_PARTS.parts, { id: 'part-3', from: '011', to: '012', status: 'draft' }] };
    await writeFile(join(folder, 'episode.json'), JSON.stringify(stale));
    await saveEpisode(folder, TWO_PARTS);
    assert.deepEqual(await episodeOn(folder), TWO_PARTS);
  });
});

test('the blocks that replaced older ones are undone too (the episode before names lines the script has again)', async () => {
  await withCoupon(async (folder) => {
    const newer = { ...TWO_PARTS, blocks: { hook: { from: '098', to: '098' }, title: { from: '099', to: '099' } } };
    await writeFile(join(folder, 'episode.json'), JSON.stringify(newer));
    const before = { ...TWO_PARTS, blocks: { hook: { from: '001', to: '001' }, title: { from: '002', to: '002' } } };
    await saveEpisode(folder, before);
    assert.deepEqual(await episodeOn(folder), before);
  });
});

test("an episode is still checked by its schema and against the saved script's lines, with core's messages; nothing is written", async () => {
  await withCoupon(async (folder) => {
    await assert.rejects(saveEpisode(folder, { ...TWO_PARTS, parts: [{ id: 'part-1', from: '003', to: '099', status: 'draft' }] }), /parte "part-1": a fala "099" não existe no roteiro/);
    await assert.rejects(saveEpisode(folder, { version: 2, parts: [] }), (error: Error) => error.name === 'ZodError');
    await assert.rejects(readFile(join(folder, 'episode.json'), 'utf8'), 'nothing written');
  });
});

test('a folder whose script.json is missing is refused with the project problem, not a crash', async () => {
  await withCoupon(async (folder) => {
    await rm(join(folder, 'script.json'));
    await assert.rejects(saveEpisode(folder, TWO_PARTS), /script\.json/);
  });
});
