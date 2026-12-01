import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Silhouette } from '../../../src/domain/drawing/Silhouette.ts';
import { PROP_GROUPS } from '../../../src/domain/stage/ElementFacts.ts';
import { PropFrame } from '../../../src/domain/stage/PropFrame.ts';
import { libraryModule, readLibrary } from '../../../src/presentation/cli/library/buildLibrary.ts';
import type { PropArt, PropPart, PropShape } from '../../../src/presentation/props/PropArt.ts';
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

for (const [batch, count] of Object.entries({ a: 13, b: 13, fofo: 6, 'bologna-1': 19, 'bologna-2': 9, 'bologna-3': 10, 'bologna-4': 17 })) {
  test(`every id of the objects batch ${batch.toUpperCase()} sheet is in the library`, async () => {
    const sheet = JSON.parse(await readFile(fileURLToPath(new URL(`../../../library/sheets/objects-${batch}.json`, import.meta.url)), 'utf8')) as { ids: string[] };
    const ids = new Set(PROP_ASSETS.map(({ id }) => id));
    assert.equal(sheet.ids.length, count);
    sheet.ids.forEach((id) => assert.ok(ids.has(id), id));
  });
}

for (const [batch, count] of Object.entries({ 'bologna-1': 10, 'bologna-2': 13, 'bologna-3': 16 })) {
  test(`every id of the inserts ${batch} sheet is an insert drawing of the library`, async () => {
    const sheet = JSON.parse(await readFile(fileURLToPath(new URL(`../../../library/sheets/inserts-${batch}.json`, import.meta.url)), 'utf8')) as { ids: string[] };
    const inserts = new Set(PROP_ASSETS.filter(({ group }) => group === 'inserts').map(({ id }) => id));
    assert.equal(sheet.ids.length, count);
    sheet.ids.forEach((id) => assert.ok(inserts.has(id), id));
  });
}

test('a kite on the floor stands on the bottom of its drawing, and sways (held or not) around its bridle, where the hand holds it', () => {
  const kite = propAsset('kite')!;
  // its ground is the tail's tip, at the bottom of the drawing: nothing of it goes below the floor but that tip's chalk
  const box = PropFrame.of(kite).rectangleFor({ x: 300, y: 800 }, 200);
  assert.ok(box.y + box.height - 800 <= 0.02 * 200, `${box.y + box.height}`);
  assert.ok(kite.ground.y > kite.anchors.grip!.y);
  assert.deepEqual(PropFrame.of(kite).pivot(), kite.anchors.grip);
});

test('the umbrella, the kite and the balloon cover faces only with their canopy, sail and ball, not with a shaft or string', () => {
  for (const id of ['umbrella', 'kite', 'kite-line', 'balloon']) {
    const { cover, viewBox } = propAsset(id)!;
    assert.ok(cover && cover.height < viewBox.height * 0.7, id);
  }
  // the umbrella and the balloon are held below their cover (the kite by the bridle, on its sail)
  for (const id of ['umbrella', 'balloon']) {
    const { cover, anchors } = propAsset(id)!;
    assert.ok(anchors.grip!.y > cover!.y + cover!.height, `${id}: the grip is below the cover`);
  }
});

test('every part that opens, spins, sways or flutters turns at a pivot of its own (a hinge, a hub, a fork), not at the ground', () => {
  const partsOf = (parts: readonly PropPart[]): PropPart[] => parts.flatMap((part) => [part, ...partsOf(part.parts)]);
  for (const asset of PROP_ASSETS) {
    const turning = (['open', 'spin', 'sway', 'flutter'] as const).flatMap((motion) => asset.motions[motion]?.parts ?? []);
    const parts = partsOf(asset.art.parts);
    turning.forEach((id) => assert.ok(parts.find((part) => part.id === id)?.pivot, `${asset.id}/${id}`));
  }
});

test('the lamp, the TV, the phone and the laptop have a soft halo (data-glow) inside their light parts, and nothing else does', () => {
  const partsOf = (parts: readonly PropPart[]): PropPart[] => parts.flatMap((part) => [part, ...partsOf(part.parts)]);
  for (const asset of PROP_ASSETS) {
    const lightParts = new Set(asset.motions.light?.parts ?? []);
    const inLight = partsOf(asset.art.parts).filter(({ id }) => lightParts.has(id)).flatMap(({ shapes }) => shapes);
    const everywhere = allShapes(asset.art);
    const halos = everywhere.filter(({ glow }) => glow);
    assert.ok(halos.every((halo) => inLight.includes(halo)), `${asset.id}: a halo outside its light parts`);
    assert.equal(halos.length > 0, ['lamp', 'tv', 'phone', 'laptop'].includes(asset.id), asset.id);
  }
});
