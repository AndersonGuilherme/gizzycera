import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ANIMAL_LIBRARY } from '../../../src/presentation/rigs/animals/animalLibrary.ts';
import { CHALK_WIDTH } from '../../../src/presentation/rigs/animals/animalLook.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import { BUNNY } from '../../../src/presentation/rigs/quadruped/designs/bunny.ts';
import { CAT } from '../../../src/presentation/rigs/quadruped/designs/cat.ts';
import { DOG } from '../../../src/presentation/rigs/quadruped/designs/dog.ts';
import { BIRD } from '../../../src/presentation/rigs/bird/designs/bird.ts';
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

test('the dog walks and the bunny hops, on the four-legged rig', () => {
  const entry = (id: string) => ANIMAL_LIBRARY.find((animal) => animal.id === id);
  assert.deepEqual(entry('dog'), {
    id: 'dog', names: { 'pt-BR': 'cão', en: 'dog' }, group: 'quadruped', tags: { 'pt-BR': ['cão', 'cachorro', 'bicho', 'casa'], en: ['dog', 'puppy', 'pet', 'home'] },
    rig: 'quadruped', parameters: { animal: 'dog' }, motions: ['idle', 'walk'], travel: 'walk', colors: ['coat', 'accent', 'eyeColor'],
  });
  assert.deepEqual(entry('bunny'), {
    id: 'bunny', names: { 'pt-BR': 'coelho', en: 'bunny' }, group: 'quadruped', tags: { 'pt-BR': ['coelho', 'bicho', 'jardim'], en: ['bunny', 'rabbit', 'pet', 'garden'] },
    rig: 'quadruped', parameters: { animal: 'bunny' }, motions: ['idle', 'hop'], travel: 'hop', colors: ['coat', 'accent', 'eyeColor'],
  });
  assert.deepEqual([DOG.travel, BUNNY.travel], ['walk', 'hop']);
});

test('each animal stands as tall as its own drawing: its head box (which holds every tilt and lift) and the chalk', () => {
  const catalog = new RigCatalogFromRegistry(rigRegistry);
  for (const [animal, design] of [['cat', CAT], ['dog', DOG], ['bunny', BUNNY]] as const) {
    const stance = catalog.stance('quadruped', { animal })!;
    assert.deepEqual(stance.head, design.headBox, animal);
    assert.equal(stance.top, design.headBox.y - CHALK_WIDTH, animal);
  }
  const top = (animal: string) => catalog.stance('quadruped', { animal })!.top!;
  assert.ok(top('bunny') < top('cat'), 'the bunny\'s long ears reach above the cat');
});

test('the catalog gives an animal no hand, so a hold on it is refused, and a stance as tall as its drawing', () => {
  const catalog = new RigCatalogFromRegistry(rigRegistry);
  assert.equal(catalog.hand('quadruped', 'neutral'), undefined);
  const stance = catalog.stance('quadruped', { animal: 'cat' })!;
  assert.ok(stance.top! > stance.viewBox.y + 250, `a cat is much shorter than a person (top ${stance.top})`);
  assert.ok(stance.head!.y >= stance.top! && stance.head!.y + stance.head!.height < stance.feet.y, 'the head is inside the drawing, above the feet');
  assert.deepEqual(stance.head, CAT.headBox, 'the head box is the animal design\'s');
});

test('every id of the four-legged sheet is in the library', async () => {
  const path = fileURLToPath(new URL('../../../library/sheets/animals-quadruped.json', import.meta.url));
  const sheet = JSON.parse(await readFile(path, 'utf8')) as { kind: string; ids: string[] };
  const ids = new Set(ANIMAL_LIBRARY.map(({ id }) => id));
  assert.equal(sheet.kind, 'animals');
  assert.deepEqual(sheet.ids, ['cat', 'dog', 'bunny']);
  sheet.ids.forEach((id) => assert.ok(ids.has(id), id));
});

test('the bird is in the library, on the bird rig, flying', () => {
  assert.deepEqual(ANIMAL_LIBRARY.find(({ id }) => id === 'bird'), {
    id: 'bird', names: { 'pt-BR': 'passarinho', en: 'bird' }, group: 'bird',
    tags: { 'pt-BR': ['passarinho', 'pássaro', 'ave', 'bicho', 'céu', 'jardim'], en: ['bird', 'songbird', 'pet', 'sky', 'garden'] },
    rig: 'bird', parameters: { animal: 'bird' }, motions: ['idle', 'hop', 'fly'], travel: 'fly', colors: ['coat', 'accent', 'eyeColor'],
  });
  assert.equal(BIRD.travel, 'fly');
});

test('every id of the bird sheet is in the library', async () => {
  const path = fileURLToPath(new URL('../../../library/sheets/animals-bird.json', import.meta.url));
  const sheet = JSON.parse(await readFile(path, 'utf8')) as { kind: string; ids: string[] };
  assert.equal(sheet.kind, 'animals');
  assert.deepEqual(sheet.ids, ['bird']);
});

test('the fish is in the library, on the swimmer rig, always swimming', () => {
  assert.deepEqual(ANIMAL_LIBRARY.find(({ id }) => id === 'fish'), {
    id: 'fish', names: { 'pt-BR': 'peixe', en: 'fish' }, group: 'swimmer',
    tags: { 'pt-BR': ['peixe', 'peixinho', 'bicho', 'água', 'mar', 'aquário'], en: ['fish', 'pet', 'water', 'sea', 'aquarium'] },
    rig: 'swimmer', parameters: { animal: 'fish' }, motions: ['swim'], travel: 'swim', colors: ['coat', 'accent', 'eyeColor'],
  });
  assert.deepEqual(Object.keys(rigRegistry.get('swimmer').gaits!), ['swim']);
});

test('every id of the swimmer sheet is in the library', async () => {
  const path = fileURLToPath(new URL('../../../library/sheets/animals-swimmer.json', import.meta.url));
  const sheet = JSON.parse(await readFile(path, 'utf8')) as { kind: string; ids: string[] };
  assert.equal(sheet.kind, 'animals');
  assert.deepEqual(sheet.ids, ['fish']);
});

test('the butterfly is in the library, on the insect rig, fluttering as it goes', () => {
  assert.deepEqual(ANIMAL_LIBRARY.find(({ id }) => id === 'butterfly'), {
    id: 'butterfly', names: { 'pt-BR': 'borboleta', en: 'butterfly' }, group: 'insect',
    tags: { 'pt-BR': ['borboleta', 'inseto', 'bicho', 'jardim', 'flor', 'céu'], en: ['butterfly', 'insect', 'bug', 'garden', 'flower', 'sky'] },
    rig: 'insect', parameters: { animal: 'butterfly' }, motions: ['flutter', 'idle'], travel: 'flutter', colors: ['coat', 'accent', 'eyeColor'],
  });
  assert.deepEqual(Object.keys(rigRegistry.get('insect').gaits!).sort(), ['flutter', 'idle']);
});

test('every id of the insect sheet is in the library', async () => {
  const path = fileURLToPath(new URL('../../../library/sheets/animals-insect.json', import.meta.url));
  const sheet = JSON.parse(await readFile(path, 'utf8')) as { kind: string; ids: string[] };
  assert.equal(sheet.kind, 'animals');
  assert.deepEqual(sheet.ids, ['butterfly']);
});
