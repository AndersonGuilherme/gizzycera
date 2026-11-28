import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROP_ASSETS } from '../../../src/presentation/props/propLibrary.ts';
import { SCENE_LIBRARY, SceneLibraryFromCatalog } from '../../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

test('the library serves the generated props and the animals by id', () => {
  const library = new SceneLibraryFromCatalog();
  assert.equal(library.prop('ball')?.group, 'toys');
  assert.equal(library.prop('nope'), undefined);
  assert.deepEqual(library.props().map(({ id }) => id), PROP_ASSETS.map(({ id }) => id));
  assert.deepEqual(library.animals().map(({ id }) => id), ['cat', 'dog', 'bunny', 'bird', 'fish', 'butterfly']);
});

test('the library may be given its own props and animals', () => {
  const fake = new FakeSceneLibrary();
  const library = new SceneLibraryFromCatalog(fake.props(), fake.animals());
  assert.equal(library.animal('cat')?.rig, 'test-animal');
  assert.equal(library.animal('nope'), undefined);
  assert.equal(library.prop('kite')?.wind, 'flutter');
});

test('the shared library is the catalog one', () => {
  assert.equal(SCENE_LIBRARY.prop('ball')?.id, 'ball');
});
