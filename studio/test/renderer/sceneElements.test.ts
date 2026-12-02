import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elementsOf, freshElementId, matchesSearch, positionFromPointer, sceneAt, takenIdsAt, withElementAmong, withElementPatch, withoutElement } from '../../src/renderer/editor/sceneElements.ts';
import type { LineJson } from '../../src/shared/script.ts';
import { CAT, INHERITING, KITE, OPENING, withElement } from './elementFixtures.ts';

test('an element added to a line that opens a scenario goes into its scene, with a fresh id', () => {
  const once = withElement(OPENING, KITE, 'center'); const twice = withElement(once, KITE, 'left');
  assert.deepEqual((twice.scene as { props: unknown[] }).props, [{ prop: 'kite', id: 'kite', position: 'center' }, { prop: 'kite', id: 'kite-2', position: 'left' }]);
  assert.deepEqual((withElement(OPENING, CAT, 'far-left').scene as { extras: unknown[] }).extras, [{ animal: 'cat', id: 'cat', position: 'far-left' }]);
});

test('on a line that inherits the scene, adding and removing are line changes', () => {
  const added = withElement(INHERITING, KITE, 'sky-left');
  assert.deepEqual(added.props, [{ id: 'kite', prop: 'kite', position: 'sky-left' }]);
  assert.deepEqual(withoutElement({ ...INHERITING, props: [] }, 'ball', 'prop').props, [{ id: 'ball', remove: true }]);
});

test('a dragged point is a frame fraction with two decimals, kept inside the frame', () => {
  assert.deepEqual(positionFromPointer({ left: 10, top: 20, width: 200, height: 100 }, { x: 110, y: 45 }), { x: 0.5, y: 0.25 });
  assert.deepEqual(positionFromPointer({ left: 0, top: 0, width: 100, height: 100 }, { x: 150, y: -5 }), { x: 1, y: 0 });
});

test('search matches names and tags in the chosen language, without accents', () => {
  assert.equal(matchesSearch(KITE, 'VENTO', 'pt-BR'), true); assert.equal(matchesSearch(KITE, 'pipa', 'en'), false); assert.equal(matchesSearch(CAT, 'gato', 'pt-BR'), true);
  assert.equal(matchesSearch({ ...CAT, names: { 'pt-BR': 'cão', en: 'dog' } }, 'cao', 'pt-BR'), true);
  assert.equal(matchesSearch(KITE, '  ', 'en'), true, 'an empty search shows everything');
});

test('the rows of a line: its scene lists when it opens a scenario, else its own additions and changes (not removals)', () => {
  const scene = withElementPatch(withElement(withElement(OPENING, KITE, 'center'), CAT, 'far-left'), 'kite', { motion: 'flutter', colors: { main: '#ff0000' }, layer: 'front' });
  assert.deepEqual(elementsOf(scene), [
    { kind: 'prop', id: 'kite', libraryId: 'kite', place: 'center', motion: 'flutter', colors: { main: '#ff0000' }, layer: 'front', scale: 1, label: '', labelFields: {}, holder: undefined },
    { kind: 'animal', id: 'cat', libraryId: 'cat', place: 'far-left', motion: undefined, colors: undefined, layer: undefined, scale: 1, label: '', labelFields: {}, holder: undefined },
  ]);
  const changes: LineJson = { ...INHERITING, props: [{ id: 'kite', motion: 'spin' }, { id: 'ball', remove: true }], extras: [{ id: 'dog', animal: 'dog', position: 'right' }] };
  assert.deepEqual(elementsOf(changes).map(({ kind, id, libraryId }) => [kind, id, libraryId]), [['prop', 'kite', ''], ['animal', 'dog', 'dog']]);
  assert.deepEqual(elementsOf({ ...INHERITING, scene: { type: 'title', title: 'Oi' } }), []);
});

test('a patch changes one element; an undefined field leaves it', () => {
  const placed = withElementPatch(withElement(OPENING, KITE, 'center'), 'kite', { position: { x: 0.4, y: 0.3 }, motion: 'flutter' });
  assert.deepEqual((placed.scene as { props: unknown[] }).props, [{ prop: 'kite', id: 'kite', position: { x: 0.4, y: 0.3 }, motion: 'flutter' }]);
  const unset = withElementPatch(placed, 'kite', { motion: undefined });
  assert.deepEqual((unset.scene as { props: unknown[] }).props, [{ prop: 'kite', id: 'kite', position: { x: 0.4, y: 0.3 } }]);
  const changed = withElementPatch(withElement(INHERITING, CAT, 'left'), 'cat', { motion: 'walk' });
  assert.deepEqual(changed.extras, [{ id: 'cat', animal: 'cat', position: 'left', motion: 'walk' }]);
});

test('removing: from the scene it is dropped (the empty list goes); a line addition is dropped; a line change becomes a removal', () => {
  const scene = withoutElement(withElement(OPENING, KITE, 'center'), 'kite');
  assert.deepEqual(scene.scene, OPENING.scene);
  assert.equal('props' in withoutElement(withElement(INHERITING, KITE, 'left'), 'kite'), false);
  assert.deepEqual(withoutElement({ ...INHERITING, extras: [{ id: 'cat', motion: 'walk' }] }, 'cat').extras, [{ id: 'cat', remove: true }]);
});

test('a fresh id is never taken, never a position name, and avoids the ids the line can see', () => {
  assert.equal(freshElementId(OPENING, 'kite'), 'kite');
  assert.equal(freshElementId(withElement(OPENING, KITE, 'left'), 'kite'), 'kite-2');
  assert.equal(freshElementId(OPENING, 'center'), 'center-2');
  assert.equal(freshElementId(INHERITING, 'kite', ['kite', 'kite-2']), 'kite-3');
  const among = withElementAmong(INHERITING, { entry: KITE, place: 'left', taken: ['kite'] });
  assert.deepEqual(among.props, [{ id: 'kite-2', prop: 'kite', position: 'left' }]);
});

test('the scene of a line is the one it opens or the last one above it', () => {
  const lines = [OPENING, INHERITING, { ...INHERITING, id: '03' }];
  assert.deepEqual(sceneAt(lines, 2), { index: 0, scene: OPENING.scene });
  assert.equal(sceneAt([INHERITING], 0), undefined);
});

test('the ids taken at a line are those of its whole scene run (later lines too), not of the next scene', () => {
  const later = { ...INHERITING, id: '03', props: [{ id: 'ball', prop: 'ball', position: 'left' }] };
  const next = { ...OPENING, id: '04', scene: { type: 'scenario', background: { vector: 'room' }, characters: [], props: [{ prop: 'apple', id: 'apple' }] } };
  assert.deepEqual(takenIdsAt([withElement(OPENING, KITE, 'center'), INHERITING, later, next], 1), ['kite', 'ball']);
});

test('removing looks up the kind: an inherited animal becomes an extras removal; an id the line does not hold, without its kind, changes nothing', () => {
  assert.deepEqual(withoutElement(INHERITING, 'cat', 'animal').extras, [{ id: 'cat', remove: true }]);
  // an id the line does not hold needs its kind: one list of the line is no guess
  const listed: LineJson = { ...INHERITING, extras: [] };
  assert.equal(withoutElement(listed, 'cat'), listed);
  assert.equal(withoutElement(INHERITING, 'cat'), INHERITING);
});
