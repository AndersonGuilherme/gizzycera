import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneModesOf } from '../../src/renderer/editor/sceneContinuity.ts';

test('the first line of the script has nothing before it: it can only open a scene, never "continua a anterior"', () => {
  assert.deepEqual(sceneModesOf(0), ['new']);
});

test('every later line may continue the scene before it (chapters do not cut scenes) or open a new one', () => {
  assert.deepEqual(sceneModesOf(1), ['inherit', 'new']);
  assert.deepEqual(sceneModesOf(12), ['inherit', 'new']);
});
