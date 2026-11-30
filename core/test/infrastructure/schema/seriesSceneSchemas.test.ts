import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneProblems } from '../../../src/infrastructure/schema/sceneCheck.ts';

const card = { type: 'series-title', question: 'E agora?' };

test('a title card may carry a scenario background and up to three cast ids', () => {
  assert.deepEqual(sceneProblems({ ...card, background: { vector: 'field' }, cast: ['fofo', 'nina', 'pino'] }), []);
});

test('four cast ids and a colour the backdrop does not have are errors; a flat card with nothing else is fine', () => {
  assert.notDeepEqual(sceneProblems({ ...card, cast: ['a', 'b', 'c', 'd'] }), []);
  assert.notDeepEqual(sceneProblems({ ...card, background: { vector: 'field', colors: { nope: '#000000' } } }), []);
  assert.deepEqual(sceneProblems(card), []);
});
