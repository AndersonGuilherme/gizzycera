import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Silhouette } from '../../../src/domain/drawing/Silhouette.ts';
import { PROP_GROUPS } from '../../../src/domain/stage/ElementFacts.ts';
import { libraryModule, readLibrary } from '../../../src/presentation/cli/library/buildLibrary.ts';
import type { PropArt, PropShape } from '../../../src/presentation/props/PropArt.ts';
import { PROP_ASSETS, propAsset } from '../../../src/presentation/props/propLibrary.ts';

const GENERATED = fileURLToPath(new URL('../../../src/presentation/props/library/propLibrary.generated.ts', import.meta.url));

const allShapes = (art: Pick<PropArt, 'shapes' | 'parts'>): PropShape[] => [...art.shapes, ...art.parts.flatMap(allShapes)];

test('the generated module is up to date with core/library (run npm run library)', async () => {
  const expected = libraryModule(await readLibrary(fileURLToPath(new URL('../../../library/props', import.meta.url))));
  assert.equal(await readFile(GENERATED, 'utf8'), expected);
});

test('every library item is complete and drawable', () => {
  const ids = PROP_ASSETS.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const asset of PROP_ASSETS) {
    assert.ok(asset.names['pt-BR'] && asset.names.en, asset.id);
    assert.ok(asset.tags['pt-BR'].length > 0 && asset.tags.en.length > 0, asset.id);
    assert.ok(asset.size > 0 && asset.size <= 3, asset.id);
    assert.ok(PROP_GROUPS.includes(asset.group), asset.id);
    allShapes(asset.art).forEach(({ d }) => assert.doesNotThrow(() => Silhouette.parse(d), asset.id));
  }
});

test('the ball is in the library, found by id', () => {
  assert.equal(propAsset('ball')?.group, 'toys');
  assert.equal(propAsset('no-such-thing'), undefined);
});

test('every id of the objects batch A sheet is in the library', async () => {
  const sheet = JSON.parse(await readFile(fileURLToPath(new URL('../../../library/sheets/objects-a.json', import.meta.url)), 'utf8')) as { ids: string[] };
  const ids = new Set(PROP_ASSETS.map(({ id }) => id));
  assert.equal(sheet.ids.length, 13);
  sheet.ids.forEach((id) => assert.ok(ids.has(id), id));
});
