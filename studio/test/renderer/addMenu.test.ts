import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADD_ITEMS, addMenuOf } from '../../src/renderer/editor/addMenu.ts';

test('"Adicionar na cena" offers an object, a sound effect, an interaction and a music change, in that order', () => {
  assert.deepEqual(ADD_ITEMS, ['object', 'effect', 'interaction', 'music']);
});

test('in a scenario every item is offered; objects and interactions need a stage, so another scene offers only the sound ones', () => {
  assert.deepEqual(addMenuOf('scenario'), { object: true, effect: true, interaction: true, music: true });
  assert.deepEqual(addMenuOf('title'), { object: false, effect: true, interaction: false, music: true });
  assert.deepEqual(addMenuOf(undefined), { object: false, effect: true, interaction: false, music: true }, 'before any scene');
});
