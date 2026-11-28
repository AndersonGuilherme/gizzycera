import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placerSceneOf } from '../../src/renderer/editor/placerScene.ts';
import { INHERITING, OPENING } from './elementFixtures.ts';

test('the small preview draws the scenario above with the placing changes of the lines down to this one, at frame 0', () => {
  const kite = { ...INHERITING, props: [{ id: 'kite', prop: 'kite', position: 'left' }], moves: [{ who: 'kite', path: 'arc' }] };
  const dark = { ...INHERITING, id: '03', lights: 'off', props: [{ id: 'kite', motion: 'flutter' }] };
  const placer = placerSceneOf([OPENING, kite, dark, { ...INHERITING, id: '04' }], 2);
  assert.deepEqual(placer, { scene: OPENING.scene, events: [{ frame: 0, changes: { props: kite.props } }, { frame: 0, changes: { props: dark.props, lights: 'off' } }] });
  assert.deepEqual(placerSceneOf([OPENING], 0), { scene: OPENING.scene, events: [] });
});

test('outside a scenario there is no preview', () => {
  assert.equal(placerSceneOf([{ ...OPENING, scene: { type: 'title', title: 'Oi' } }, INHERITING], 1), undefined);
  assert.equal(placerSceneOf([INHERITING], 0), undefined);
});
