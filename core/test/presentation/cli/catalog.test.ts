import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogSource } from '../../../src/presentation/cli/composition/catalog.ts';
import { VECTOR_BACKGROUNDS } from '../../../src/domain/scenario/BackgroundSource.ts';
import { EFFECT_TYPES } from '../../../src/domain/script/SceneElements.ts';
import { PROP_ASSETS } from '../../../src/presentation/props/propLibrary.ts';
import { ANIMAL_LIBRARY } from '../../../src/presentation/rigs/animals/animalLibrary.ts';

const inPackage = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

async function jsonIds(folder: string): Promise<string[]> {
  return (await readdir(inPackage(folder))).filter((file) => file.endsWith('.json')).map((file) => basename(file, '.json'));
}

const sorted = (ids: readonly string[]) => [...ids].sort();

// The "never drifts" guarantee: every item of every registry is in the catalog, and nothing else is.
test('the catalog lists every id of every registry, each kind exactly once', async () => {
  const items = await catalogSource().items();
  const idsOf = (kind: string) => sorted(items.filter((item) => item.kind === kind).map(({ id }) => id));
  const eras = await Promise.all(['past', 'present', 'future'].map((era) => jsonIds(`casts/presets/${era}`)));
  assert.deepEqual(idsOf('character'), sorted(eras.flat()));
  assert.deepEqual(idsOf('creature'), sorted(await jsonIds('casts/presets/creatures')));
  assert.deepEqual(idsOf('animal'), sorted(ANIMAL_LIBRARY.map(({ id }) => id)));
  assert.deepEqual(idsOf('prop'), sorted(PROP_ASSETS.map(({ id }) => id)));
  assert.deepEqual(idsOf('background'), sorted(VECTOR_BACKGROUNDS));
  assert.deepEqual(idsOf('scene'), sorted(await jsonIds('presets/scenes')));
  assert.deepEqual(idsOf('effect'), sorted(EFFECT_TYPES));
  assert.equal(items.length, eras.flat().length + (await jsonIds('casts/presets/creatures')).length + ANIMAL_LIBRARY.length
    + PROP_ASSETS.length + VECTOR_BACKGROUNDS.length + (await jsonIds('presets/scenes')).length + EFFECT_TYPES.length);
});

test('every catalog item has both names, a group with both names and tags, and the era of a character', async () => {
  const items = await catalogSource().items();
  const named = (names: { 'pt-BR': string; en: string }) => names['pt-BR'] !== '' && names.en !== '';
  for (const item of items) {
    assert.ok(named(item.names), `${item.kind}/${item.id}: names`);
    assert.ok(item.group !== '' && named(item.groupNames), `${item.kind}/${item.id}: group`);
    assert.ok(item.tags['pt-BR'].length + item.tags.en.length > 0, `${item.kind}/${item.id}: tags`);
  }
  const bia = items.find((item) => item.kind === 'character' && item.id === 'bia')!;
  assert.equal(bia.group, 'present');
  const castle = items.find((item) => item.kind === 'background' && item.id === 'medieval-castle')!;
  assert.deepEqual(castle.names, { 'pt-BR': 'castelo medieval', en: 'medieval castle' });
  assert.ok(castle.palette && castle.colors.every((slot) => castle.palette![slot]?.startsWith('#')));
  const ball = items.find((item) => item.kind === 'prop' && item.id === 'ball');
  assert.ok(ball === undefined || ball.size !== undefined);
});

// The site's committed catalog (site/catalog/catalog.json, written by `gizzy catalog`) lists what the registries have:
// an item added or removed without running `npm run catalog -- ../site/catalog` fails here.
test('the site catalog lists the same items as the registries (run `npm run catalog -- ../site/catalog` after a change)', async () => {
  const site = JSON.parse(await readFile(inPackage('../site/catalog/catalog.json'), 'utf8')) as readonly { kind: string; id: string }[];
  const keys = (items: readonly { kind: string; id: string }[]) => sorted(items.map(({ kind, id }) => `${kind}/${id}`));
  assert.deepEqual(keys(site), keys(await catalogSource().items()));
});
