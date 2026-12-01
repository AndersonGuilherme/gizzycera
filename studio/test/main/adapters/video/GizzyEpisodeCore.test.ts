import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planOf } from 'gizzycera-core/src/application/use-cases/episode/episodeTargets.ts';
import { DomainError } from 'gizzycera-core/src/domain/DomainError.ts';
import { Episode } from 'gizzycera-core/src/domain/episode/Episode.ts';
import { episodeSchema } from 'gizzycera-core/src/infrastructure/schema/episodeSchema.ts';
import { cutVariant, episodeFailure, GizzyEpisodeCore } from '../../../../src/main/adapters/video/GizzyEpisodeCore.ts';

const range = (id: string) => ({ from: id, to: id });
const EPISODE = Episode.of({
  version: 1,
  blocks: { hook: range('a'), title: range('b'), closing: range('e') },
  parts: [{ id: 'part-1', ...range('c'), status: 'draft' }, { id: 'part-2', ...range('d'), status: 'draft' }],
}, ['a', 'b', 'c', 'd', 'e']);

test("a cut's files are the ones core's episode render writes (its own variant naming, not a copy)", async () => {
  assert.equal(cutVariant({ part: 2 }), planOf({ part: 2 }, EPISODE).variant);
  assert.equal(cutVariant({ full: true }), planOf({ full: true }, EPISODE).variant);
  assert.deepEqual(await new GizzyEpisodeCore().outputFiles({ part: 2 }), { video: 'output/video-part-2.mp4', captions: 'output/captions-part-2.srt' });
});

test("core's refusal of an episode reads as the Studio's: a schema's issues by field, a DomainError's own message", () => {
  const schema = episodeSchema.safeParse({ version: 2, parts: [] });
  const refused = episodeFailure(schema.error) as { code: string; details: readonly string[] };
  assert.equal(refused.code, 'invalid-request');
  assert.match(refused.details[0] ?? '', /^version: /);
  const domain = episodeFailure(new DomainError('a parte 3 não existe (há 2)')) as { code: string; message: string };
  assert.deepEqual([domain.code, domain.message], ['invalid-request', 'a parte 3 não existe (há 2)']);
  const other = new Error('disco cheio');
  assert.equal(episodeFailure(other), other);
});

const COUPON = new URL('../../../../../core/examples/coupon-lesson/pt-BR', import.meta.url).pathname;
const TWO_PARTS = { version: 1, parts: [{ id: 'part-1', from: '003', to: '005', status: 'draft' }, { id: 'part-2', from: '006', to: '009', status: 'draft' }] };

async function withCoupon(use: (folder: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-episode-save-'));
  try {
    const folder = join(parent, 'cupom');
    await cp(COUPON, folder, { recursive: true, filter: (source) => !source.includes(`${COUPON}/output`) });
    await use(folder);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

test('undo of a part or the blocks: the episode before is written although the one on disk names lines the saved script lost', async () => {
  await withCoupon(async (folder) => {
    // The script as undo saved it (no line 011), and the episode.json the AI step wrote (its part over 011–012).
    await writeFile(join(folder, 'episode.json'), JSON.stringify({ ...TWO_PARTS, parts: [...TWO_PARTS.parts, { id: 'part-3', from: '011', to: '012', status: 'draft' }] }));
    await new GizzyEpisodeCore().save(folder, TWO_PARTS);
    assert.deepEqual(JSON.parse(await readFile(join(folder, 'episode.json'), 'utf8')), TWO_PARTS);
  });
});

test('an episode is still checked against the saved script and by its schema before it is written', async () => {
  await withCoupon(async (folder) => {
    const core = new GizzyEpisodeCore();
    await assert.rejects(core.save(folder, { ...TWO_PARTS, parts: [{ id: 'part-1', from: '003', to: '099', status: 'draft' }] }), { code: 'invalid-request', message: /a fala "099" não existe/ });
    await assert.rejects(core.save(folder, { version: 2, parts: [] }), { code: 'invalid-request' });
    await assert.rejects(readFile(join(folder, 'episode.json'), 'utf8'), 'nothing written');
  });
});
