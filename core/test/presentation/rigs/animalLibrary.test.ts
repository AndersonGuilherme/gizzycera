import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ANIMAL_LIBRARY } from '../../../src/presentation/rigs/animals/animalLibrary.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import { CAT } from '../../../src/presentation/rigs/quadruped/designs/cat.ts';
import { RigCatalogFromRegistry } from '../../../src/presentation/rigs/RigCatalogFromRegistry.ts';

test('every library animal points at a registered rig, a real option, and motions the rig knows', () => {
  for (const animal of ANIMAL_LIBRARY) {
    const rig = rigRegistry.get(animal.rig);
    assert.ok(rig.parameters.animal?.options?.includes(String(animal.parameters.animal)), animal.id);
    assert.ok(animal.motions.includes(animal.travel), animal.id);
    animal.colors.forEach((name) => assert.equal(rig.parameters[name]?.type, 'color', `${animal.id}.${name}`));
    assert.equal(rig.hand, undefined, `${animal.id} has no hands`);
  }
});

test('the cat is in the library, on the four-legged rig, walking', () => {
  assert.deepEqual(ANIMAL_LIBRARY.find(({ id }) => id === 'cat'), {
    id: 'cat', names: { 'pt-BR': 'gato', en: 'cat' }, group: 'quadruped', tags: { 'pt-BR': ['gato', 'bicho', 'casa'], en: ['cat', 'pet', 'home'] },
    rig: 'quadruped', parameters: { animal: 'cat' }, motions: ['idle', 'walk'], travel: 'walk', colors: ['coat', 'accent', 'eyeColor'],
  });
});

test('the catalog gives an animal no hand, so a hold on it is refused, and a stance as tall as its drawing', () => {
  const catalog = new RigCatalogFromRegistry(rigRegistry);
  assert.equal(catalog.hand('quadruped', 'neutral'), undefined);
  const stance = catalog.stance('quadruped', { animal: 'cat' })!;
  assert.ok(stance.top! > stance.viewBox.y + 250, `a cat is much shorter than a person (top ${stance.top})`);
  assert.ok(stance.head!.y >= stance.top! && stance.head!.y + stance.head!.height < stance.feet.y, 'the head is inside the drawing, above the feet');
  assert.deepEqual(stance.head, CAT.headBox, 'the head box is the animal design\'s');
  assert.ok(stance.top! <= CAT.headBox.y - 30, `the top counts a hop while celebrating (top ${stance.top})`);
});

test('every id of the four-legged sheet is in the library', async () => {
  const path = fileURLToPath(new URL('../../../library/sheets/animals-quadruped.json', import.meta.url));
  const sheet = JSON.parse(await readFile(path, 'utf8')) as { kind: string; ids: string[] };
  const ids = new Set(ANIMAL_LIBRARY.map(({ id }) => id));
  assert.equal(sheet.kind, 'animals');
  assert.ok(sheet.ids.includes('cat'));
  sheet.ids.forEach((id) => assert.ok(ids.has(id), id));
});
