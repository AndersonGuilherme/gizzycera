import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogIndexEntry, CatalogItem, ThumbnailJob } from '../../src/application/ports/Catalog.ts';
import { BuildCatalog } from '../../src/application/use-cases/BuildCatalog.ts';

const item = (kind: CatalogItem['kind'], id: string, group = 'g'): CatalogItem => ({
  kind, id, names: { 'pt-BR': id, en: id }, group, groupNames: { 'pt-BR': group, en: group }, tags: { 'pt-BR': [id], en: [id] }, colors: [], look: { id },
});

function doubles(items: readonly CatalogItem[]) {
  const rendered: ThumbnailJob[] = [];
  const saved: { folder: string; index: readonly CatalogIndexEntry[] }[] = [];
  const use = new BuildCatalog({
    source: { items: async () => items },
    renderer: { render: async (jobs) => { rendered.push(...jobs); } },
    store: { save: async (folder, index) => { saved.push({ folder, index }); } },
  });
  return { use, rendered, saved };
}

test('the index lists the items by kind (characters first), then group (eras in time order), then id, each with its thumbnail path', async () => {
  const { use, rendered, saved } = doubles([item('prop', 'ball'), item('effect', 'rain'), item('character', 'zed', 'future'), item('character', 'bia', 'present'), item('character', 'amon', 'past'), item('prop', 'apple')]);
  const index = await use.run('/out');
  assert.deepEqual(index.map(({ kind, id }) => `${kind}/${id}`), ['character/amon', 'character/bia', 'character/zed', 'prop/apple', 'prop/ball', 'effect/rain']);
  assert.equal(index[0]!.thumb, 'thumbs/character/amon.webp');
  assert.deepEqual(rendered.map(({ path }) => path), index.map(({ thumb }) => thumb));
  assert.equal(saved[0]!.folder, '/out');
  assert.equal('look' in saved[0]!.index[0]!, false);
});

test('groups that are not eras sort by id, also when one of them is named like an era', async () => {
  const index = await doubles([item('background', 'x', 'spooky'), item('background', 'y', 'past'), item('background', 'z', 'everyday')]).use.run('/out');
  assert.deepEqual(index.map(({ group }) => group), ['everyday', 'past', 'spooky']);
});

test('the same id twice in one kind is an error; the same id in two kinds is fine', async () => {
  await assert.rejects(doubles([item('prop', 'ball'), item('prop', 'ball')]).use.run('/out'), /prop "ball" aparece duas vezes/);
  const index = await doubles([item('prop', 'bird'), item('animal', 'bird')]).use.run('/out');
  assert.equal(index.length, 2);
});
