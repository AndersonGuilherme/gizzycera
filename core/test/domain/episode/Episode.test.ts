import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../src/domain/DomainError.ts';
import { Episode, type EpisodeJson } from '../../../src/domain/episode/Episode.ts';
import { episodeSchema } from '../../../src/infrastructure/schema/episodeSchema.ts';

const IDS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
const part = (id: string, from: string, to: string) => ({ id, from, to, status: 'draft' as const });
const FULL: EpisodeJson = {
  version: 1,
  parts: [part('p1', '03', '06'), part('p2', '07', '09')],
  blocks: { hook: { from: '01', to: '01' }, title: { from: '02', to: '02' }, closing: { from: '10', to: '10' } },
};
const refuses = (json: EpisodeJson, message: string) =>
  assert.throws(() => Episode.of(json, IDS), (error) => error instanceof DomainError && error.message === message);

test('builds and answers where each line is', () => {
  const episode = Episode.of(FULL, IDS);
  assert.equal(episode.partOf('05')?.id, 'p1');
  assert.equal(episode.blockOf('02'), 'title');
  assert.deepEqual(episode.outsideLines(), []);
  assert.deepEqual(episode.missingBlocks(), []);
  assert.equal(episode.mode(), 'whole');
  assert.deepEqual(episode.lineIdsOf({ from: '07', to: '09' }), ['07', '08', '09']);
  assert.equal(episode.part(2).id, 'p2');
});

test('part refuses a number out of range', () => {
  assert.throws(() => Episode.of(FULL, IDS).part(3), { message: 'a parte 3 não existe (há 2)' });
});

test('without the closing it is missing and its line is outside', () => {
  const blocks = { hook: FULL.blocks!.hook, title: FULL.blocks!.title };
  const episode = Episode.of({ ...FULL, blocks }, IDS);
  assert.deepEqual(episode.missingBlocks(), ['closing']);
  assert.deepEqual(episode.outsideLines(), ['10']);
});

test('refuses overlapping parts', () => {
  refuses({ version: 1, parts: [part('p1', '03', '07'), part('p2', '07', '09')] }, 'as partes "p1" e "p2" se sobrepõem');
});

test('refuses from after to', () => {
  refuses({ version: 1, parts: [part('p1', '06', '03')] }, 'parte "p1": "from" vem depois de "to"');
});

test('refuses an unknown line id', () => {
  refuses({ version: 1, parts: [part('p1', '03', '99')] }, 'parte "p1": a fala "99" não existe no roteiro');
  refuses({ version: 1, parts: [], blocks: { hook: { from: '99', to: '99' } } }, 'bloco hook: a fala "99" não existe no roteiro');
});

test('refuses parts out of script order and repeated ids', () => {
  refuses({ version: 1, parts: [part('p2', '07', '09'), part('p1', '03', '06')] }, 'as partes estão fora da ordem do roteiro ("p1" antes de "p2")');
  refuses({ version: 1, parts: [part('p1', '03', '04'), part('p1', '07', '09')] }, 'id de parte repetido: "p1"');
});

test('refuses a hook after the first part and a closing before the last', () => {
  refuses({ ...FULL, blocks: { hook: { from: '04', to: '04' } } }, 'o gancho e a abertura vêm antes da primeira parte');
  refuses({ ...FULL, blocks: { closing: { from: '05', to: '05' } } }, 'o fecho vem depois da última parte');
});

test('refuses overlapping blocks', () => {
  refuses({ version: 1, parts: [], blocks: { hook: { from: '01', to: '02' }, title: { from: '02', to: '02' } } }, 'bloco hook: se sobrepõe ao bloco title');
});

test('withPart, withPublished and toJson round-trip', () => {
  const base = Episode.of({ ...FULL, blocks: undefined }, IDS);
  const third = base.withPart({ from: '10', to: '10' });
  assert.deepEqual(third.part(3), { id: 'part-3', from: '10', to: '10', status: 'draft' });
  const published = { at: '2026-11-30T10:00:00Z', lines: 'a', voices: 'b' };
  const done = third.withPublished('p1', published);
  assert.equal(done.part(1).status, 'published');
  assert.deepEqual(done.part(1).published, published);
  assert.equal(done.part(2).status, 'draft');
  const summary = { text: 'resumo', through: 'p1' };
  const json = done.withSummary(summary).toJson();
  assert.deepEqual(episodeSchema.parse(json), json);
});

test('refuses blocks out of order', () => {
  const blocks = { hook: { from: '02', to: '02' }, title: { from: '01', to: '01' } };
  refuses({ version: 1, parts: [], blocks }, 'os blocos estão fora da ordem do roteiro ("title" antes de "hook")');
  refuses({ version: 1, parts: [], blocks: { title: { from: '05', to: '05' }, closing: { from: '04', to: '04' } } }, 'os blocos estão fora da ordem do roteiro ("closing" antes de "title")');
});

test('withPublished refuses an unknown part', () => {
  const published = { at: 'x', lines: 'a', voices: 'b' };
  assert.throws(() => Episode.of(FULL, IDS).withPublished('nope', published), { message: 'a parte "nope" não existe' });
});

test('an episode with blocks and no parts', () => {
  const episode = Episode.of({ version: 1, parts: [], blocks: { hook: { from: '01', to: '01' }, closing: { from: '10', to: '10' } } }, IDS);
  assert.equal(episode.blockOf('10'), 'closing');
  assert.equal(episode.partOf('05'), undefined);
  assert.deepEqual(episode.missingBlocks(), ['title']);
  assert.equal(episode.outsideLines().length, 8);
  refuses({ version: 1, parts: [], blocks: { hook: { from: '01', to: '03' }, title: { from: '03', to: '04' } } }, 'bloco hook: se sobrepõe ao bloco title');
});
