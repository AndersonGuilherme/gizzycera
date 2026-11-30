import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogIndexEntry, CatalogItem, PreviewJob, ThumbnailJob } from '../../src/application/ports/Catalog.ts';
import { BuildCatalog } from '../../src/application/use-cases/BuildCatalog.ts';

const entry = (kind: CatalogItem['kind'], id: string, group = 'g') => ({
  kind, id, names: { 'pt-BR': id, en: id }, group, groupNames: { 'pt-BR': group, en: group }, tags: { 'pt-BR': [id], en: [id] }, colors: [],
});
const item = (kind: CatalogItem['kind'], id: string, group = 'g'): CatalogItem => ({ ...entry(kind, id, group), look: { id } });
const heard = (kind: CatalogItem['kind'], id: string): CatalogItem => ({ ...entry(kind, id), seconds: 99, licence: 'CC0-1.0', listen: { file: `/pack/${id}.ogg`, seconds: 20 } });

function doubles(items: readonly CatalogItem[]) {
  const rendered: ThumbnailJob[] = [];
  const previewed: PreviewJob[] = [];
  const saved: { folder: string; index: readonly CatalogIndexEntry[] }[] = [];
  const use = new BuildCatalog({
    source: { items: async () => items },
    renderer: { render: async (jobs) => { rendered.push(...jobs); } },
    previewer: { render: async (jobs) => { previewed.push(...jobs); } },
    store: { save: async (folder, index) => { saved.push({ folder, index }); } },
  });
  return { use, rendered, previewed, saved };
}

test('the index lists the items by kind (characters first), then group (eras in time order), then id, each with its thumbnail path', async () => {
  const { use, rendered, saved } = doubles([item('prop', 'ball'), item('effect', 'rain'), item('character', 'zed', 'future'), item('character', 'bia', 'present'), item('character', 'amon', 'past'), item('prop', 'apple')]);
  const index = await use.run('/out');
  assert.deepEqual(index.map(({ kind, id }) => `${kind}/${id}`), ['character/amon', 'character/bia', 'character/zed', 'prop/apple', 'prop/ball', 'effect/rain']);
  assert.equal('thumb' in index[0]! && index[0].thumb, 'thumbs/character/amon.webp');
  assert.deepEqual(rendered.map(({ path }) => path), index.map((entry) => 'thumb' in entry && entry.thumb));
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

test('a sound or a track gets an audio preview, after the drawn kinds, and no thumbnail', async () => {
  const { use, rendered, previewed } = doubles([heard('music', 'hop'), heard('sound', 'boing'), item('effect', 'rain')]);
  const index = await use.run('/out');
  assert.deepEqual(index.map(({ kind, id }) => `${kind}/${id}`), ['effect/rain', 'sound/boing', 'music/hop']);
  assert.deepEqual(rendered.map(({ path }) => path), ['thumbs/effect/rain.webp']);
  assert.deepEqual(previewed.map(({ path, item }) => [path, 'listen' in item && item.listen.file]), [['audio/boing.mp3', '/pack/boing.ogg'], ['audio/hop.mp3', '/pack/hop.ogg']]);
  assert.deepEqual(index[2], { ...entry('music', 'hop'), seconds: 99, licence: 'CC0-1.0', audio: 'audio/hop.mp3' });
});

test('a sound and a track with the same id would share a preview file: an error', async () => {
  await assert.rejects(doubles([heard('music', 'gong'), heard('sound', 'gong')]).use.run('/out'), /audio\/gong\.mp3/);
});

test('interaction entries come after the ready scenes and before the effects, each with its thumbnail', async () => {
  const { use, rendered } = doubles([item('effect', 'rain'), item('interaction', 'hug'), item('scene', 'cave'), item('interaction', 'high-five')]);
  const index = await use.run('/out');
  assert.deepEqual(index.map(({ kind, id }) => `${kind}/${id}`), ['scene/cave', 'interaction/high-five', 'interaction/hug', 'effect/rain']);
  assert.deepEqual(rendered.filter(({ item }) => item.kind === 'interaction').map(({ path }) => path), ['thumbs/interaction/high-five.webp', 'thumbs/interaction/hug.webp']);
});
