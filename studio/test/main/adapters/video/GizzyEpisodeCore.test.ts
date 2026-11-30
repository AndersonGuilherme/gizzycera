import { test } from 'node:test';
import assert from 'node:assert/strict';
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
