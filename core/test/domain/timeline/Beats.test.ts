import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Beats } from '../../../src/domain/timeline/Beats.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';

const SCENE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'kite', id: 'k', position: 'center' }] };

test('stage fields in a beat never land in the resolved scene', () => {
  const beats = Beats.fromJson([{ frame: 10, changes: { props: [{ id: 'k', remove: true }], lights: 'off' } }]);
  assert.deepEqual(beats.appliedTo(SCENE), SCENE);
  assert.equal(beats.lastSceneChangeUntil(20), undefined);
});

test('a beat with a scene field and a stage field changes only the scene field', () => {
  const beats = Beats.fromJson([{ frame: 10, changes: { highlight: { text: 'Oi' }, wind: { strength: 1 }, expression: 'happy' } }]);
  assert.deepEqual(beats.appliedTo(SCENE), { ...SCENE, highlight: { text: 'Oi' } });
  assert.equal(beats.lastSceneChangeUntil(20), 10);
});

test('a beat shot is never applied to the scene', () => {
  const beats = Beats.fromJson([{ frame: 5, changes: { shot: { type: 'wide' } } }]);
  assert.equal('shot' in beats.appliedTo(SCENE), false);
  assert.equal(beats.lastSceneChangeUntil(20), undefined);
});
