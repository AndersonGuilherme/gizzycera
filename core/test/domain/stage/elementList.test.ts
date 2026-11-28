import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extraIdOf, mergedById, propIdOf } from '../../../src/domain/stage/elementList.ts';
import type { PropInScene } from '../../../src/domain/script/StageElements.ts';

const LIST: readonly PropInScene[] = [{ prop: 'kite', id: 'k1', position: 'left' }, { prop: 'ball', position: 'center' }, { prop: 'door', position: 'right' }];

test('an element is known by its id, or by its prop or animal name when it has none', () => {
  assert.equal(propIdOf({ prop: 'kite', id: 'k1' }), 'k1');
  assert.equal(propIdOf({ prop: 'kite' }), 'kite');
  assert.equal(extraIdOf({ animal: 'cat', position: 'left' }), 'cat');
  assert.equal(extraIdOf({ animal: 'cat', id: 'tom', position: 'left' }), 'tom');
});

test('changes edit in place, remove, and append new elements in order', () => {
  const merged = mergedById(LIST, [{ id: 'ball', scale: 2 }, { id: 'k1', remove: true }, { id: 'b2', prop: 'balloon', position: 'sky-left' }], propIdOf);
  assert.deepEqual(merged, [{ prop: 'ball', position: 'center', scale: 2 }, { prop: 'door', position: 'right' }, { id: 'b2', prop: 'balloon', position: 'sky-left' }]);
});

test('removing an unknown id changes nothing, and the list given is never changed', () => {
  assert.deepEqual(mergedById(LIST, [{ id: 'ghost', remove: true }], propIdOf), LIST);
  mergedById(LIST, [{ id: 'k1', position: 'far-left' }], propIdOf);
  assert.equal(LIST[0]?.position, 'left');
});

test('a later change sees the earlier ones', () => {
  const merged = mergedById(LIST, [{ id: 'b2', prop: 'balloon', position: 'sky-left' }, { id: 'b2', position: 'sky-right' }], propIdOf);
  assert.deepEqual(merged.at(-1), { id: 'b2', prop: 'balloon', position: 'sky-right' });
});

test('an edit that changes the derived id of an element keeps the old id explicitly', () => {
  const merged = mergedById(LIST, [{ id: 'ball', prop: 'balloon' }], propIdOf);
  assert.deepEqual(merged[1], { prop: 'balloon', position: 'center', id: 'ball' });
  const extras = mergedById([{ animal: 'cat', position: 'left' as const }], [{ id: 'cat', animal: 'dog' }], extraIdOf);
  assert.deepEqual(extras, [{ animal: 'dog', position: 'left', id: 'cat' }]);
});
