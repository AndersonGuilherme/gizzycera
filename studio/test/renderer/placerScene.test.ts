import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nudged, placerSceneOf, placerTrouble, sceneRunOf } from '../../src/renderer/editor/placerScene.ts';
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

test('the scene run of a line keeps the identities of its lines, from the opening down to it', () => {
  const lines = [INHERITING, OPENING, INHERITING, { ...INHERITING, id: '04' }];
  const run = sceneRunOf(lines, 2);
  assert.equal(run.length, 2);
  assert.equal(run[0], lines[1]);
  assert.equal(run[1], lines[2]);
  assert.deepEqual(sceneRunOf([INHERITING], 0), [INHERITING]);
});

test('arrow keys nudge a point by a hundredth (a twentieth with Shift), kept inside the frame', () => {
  assert.deepEqual(nudged({ x: 0.5, y: 0.5 }, { key: 'ArrowRight', shiftKey: false }), { x: 0.51, y: 0.5 });
  assert.deepEqual(nudged({ x: 0.5, y: 0.5 }, { key: 'ArrowUp', shiftKey: true }), { x: 0.5, y: 0.45 });
  assert.deepEqual(nudged({ x: 0.01, y: 0.99 }, { key: 'ArrowLeft', shiftKey: true }), { x: 0, y: 0.99 });
  assert.deepEqual(nudged({ x: 0.3, y: 0.98 }, { key: 'ArrowDown', shiftKey: true }), { x: 0.3, y: 1 });
  assert.equal(nudged({ x: 0.5, y: 0.5 }, { key: 'Enter', shiftKey: false }), undefined);
});

test('a scene with more characters than the aspect holds is said in words, not drawn', () => {
  const scene = (count: number) => ({ type: 'scenario', characters: ['a', 'b', 'c'].slice(0, count).map((character) => ({ character, position: 'left' })) });
  assert.equal(placerTrouble(scene(3), '9:16'), 'crowded');
  assert.equal(placerTrouble(scene(2), '9:16'), undefined);
  assert.equal(placerTrouble(scene(3), '16:9'), undefined);
});
