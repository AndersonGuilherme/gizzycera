import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROP_ASSETS } from '../../../src/presentation/props/propLibrary.ts';
import { ANIMAL_LIBRARY } from '../../../src/presentation/rigs/animals/animalLibrary.ts';
import { LIBRARY_ENTRIES } from '../../../src/presentation/studio/libraryEntries.ts';
import { characterLimitOf, characterPositionOf, ELEMENT_POSITIONS, positionPointOf } from '../../../src/presentation/studio/stagePlaces.ts';

test('the Studio sees every prop and animal of the library', () => {
  assert.equal(LIBRARY_ENTRIES.filter(({ kind }) => kind === 'prop').length, PROP_ASSETS.length);
  assert.equal(LIBRARY_ENTRIES.filter(({ kind }) => kind === 'animal').length, ANIMAL_LIBRARY.length);
});

test('a prop entry lists its motions, colour slots (with their defaults) and whether a hand can hold it', () => {
  const kite = LIBRARY_ENTRIES.find(({ kind, id }) => kind === 'prop' && id === 'kite');
  assert.ok(kite);
  assert.equal(kite.names['pt-BR'], 'pipa');
  assert.equal(kite.group, 'toys');
  assert.ok(kite.motions.includes('flutter'));
  assert.equal(kite.holdable, true);
  assert.deepEqual(Object.keys(kite.defaultColors ?? {}), kite.colors);
});

test('an animal entry carries its rig and design parameters; animals are never held', () => {
  const cat = LIBRARY_ENTRIES.find(({ kind, id }) => kind === 'animal' && id === 'cat');
  assert.deepEqual([cat?.rig, cat?.parameters, cat?.holdable, cat?.motions], ['quadruped', { animal: 'cat' }, false, ['idle', 'walk']]);
});

test('the stage places the Studio uses come from the domain', () => {
  assert.deepEqual(ELEMENT_POSITIONS.slice(0, 3), ['far-left', 'left', 'center']);
  assert.deepEqual(positionPointOf('sky-center', '16:9'), { x: 0.5, y: 0.2 });
  assert.equal(positionPointOf('center', '9:16').x, 0.5);
  assert.ok(positionPointOf('center', '9:16').y > 0.5, 'a ground position stands low in the frame');
  assert.equal(characterPositionOf('far-left'), 'left');
  assert.deepEqual([characterLimitOf('9:16'), characterLimitOf('16:9')], [2, 3]);
  assert.equal(characterPositionOf('sky-right'), 'right');
  assert.equal(characterPositionOf('center'), 'center');
  assert.deepEqual(characterPositionOf({ x: 0.4, y: 0.6 }), { x: 0.4, y: 0.6 });
});
