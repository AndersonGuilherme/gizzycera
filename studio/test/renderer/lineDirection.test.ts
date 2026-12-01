import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTION_MAX, directionEdit } from '../../src/renderer/editor/lineDirection.ts';

test('a typed direction is kept as typed; an empty one removes the field', () => {
  assert.equal(directionEdit('desanimado, evitando olhar para a Nina; pequena pausa antes'), 'desanimado, evitando olhar para a Nina; pequena pausa antes');
  assert.equal(directionEdit('carinhosa '), 'carinhosa ', 'a space while typing stays');
  assert.equal(directionEdit(''), undefined);
  assert.equal(directionEdit('   '), undefined);
});

test('a direction is cut at the core limit of 120 characters', () => {
  assert.equal(DIRECTION_MAX, 120);
  assert.equal(directionEdit('x'.repeat(130))?.length, 120);
});
