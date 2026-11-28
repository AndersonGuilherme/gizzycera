import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  holdableIds, lightableIds, litOf, movableIds, movesOf, openableIds, stageSceneAt, withMove, withoutMove, withPropLit, withStageField,
} from '../../src/renderer/editor/stageChanges.ts';
import type { LineJson } from '../../src/shared/script.ts';
import { DOOR, INHERITING, KITE, LAMP, OPENING } from './elementFixtures.ts';

test('a move per element: setting it again replaces it, removing it leaves the others', () => {
  const line = withMove(withMove(INHERITING, { who: 'kite', path: 'arc', to: 'sky-left' }), { who: 'ball', path: 'fall' });
  assert.deepEqual(withMove(line, { who: 'kite', path: 'exit-right' }).moves, [{ who: 'kite', path: 'exit-right' }, { who: 'ball', path: 'fall' }]);
  assert.deepEqual(withoutMove(line, 'kite').moves, [{ who: 'ball', path: 'fall' }]);
  assert.equal(withoutMove(withoutMove(line, 'kite'), 'ball').moves, undefined);
});

test('an interaction or a reaction is one field of the line; unset removes it', () => {
  const windy = withStageField(INHERITING, 'wind', { strength: 0.6, from: 'right' });
  assert.deepEqual(windy.wind, { strength: 0.6, from: 'right' });
  assert.equal('wind' in withStageField(windy, 'wind', undefined), false);
});

test('only holdable props are offered to hold; movable ids include the characters on stage', () => {
  const scene = { type: 'scenario', characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'kite', position: 'left' }, { prop: 'door', position: 'right' }] };
  assert.deepEqual(holdableIds({ ...OPENING, scene }, [KITE, DOOR]), ['kite']);
  assert.deepEqual(movableIds({ ...OPENING, scene }, scene, [{ id: 'nina', name: 'Nina', body: true }]), ['kite', 'door', 'nina']);
});

test('the moves of a line, read as written (anything that is not a move is left out)', () => {
  assert.deepEqual(movesOf(INHERITING), []);
  assert.deepEqual(movesOf({ ...INHERITING, moves: [{ who: 'kite', path: 'fall' }, 'nope', { path: 'arc' }] }), [{ who: 'kite', path: 'fall' }]);
});

test('the stage a line starts from: the scene with what the lines above added or took out (their patches change no id)', () => {
  const lines: LineJson[] = [
    { ...OPENING, scene: { ...(OPENING.scene as object), props: [{ prop: 'ball', position: 'center' }] } },
    { ...INHERITING, props: [{ prop: 'kite', id: 'kite', position: 'left' }, { id: 'ball', remove: true }], extras: [{ animal: 'cat', id: 'cat', position: 'far-left' }] },
    { ...INHERITING, id: '03', props: [{ id: 'kite', motion: 'flutter' }] },
    { ...INHERITING, id: '04' },
  ];
  const stage = stageSceneAt(lines, 3);
  assert.deepEqual(stage?.props, [{ prop: 'kite', id: 'kite', position: 'left' }]);
  assert.deepEqual(stage?.extras, [{ animal: 'cat', id: 'cat', position: 'far-left' }]);
  assert.equal(stageSceneAt([{ ...OPENING, scene: { type: 'talk' } }], 0), undefined);
});

test('an inheriting line moves what is on stage, with its own additions and without what it takes out', () => {
  const scene = { type: 'scenario', characters: [{ character: 'nina', position: 'left' }, { character: 'narrator', position: 'right' }], props: [{ prop: 'kite', position: 'left' }, { prop: 'ball', position: 'center' }] };
  const line: LineJson = { ...INHERITING, props: [{ id: 'ball', remove: true }, { prop: 'lamp', id: 'lamp', position: 'right' }] };
  const cast = [{ id: 'nina', name: 'Nina', body: true }, { id: 'narrator', name: 'Narrador', body: false }];
  assert.deepEqual(movableIds(line, scene, cast), ['kite', 'lamp', 'nina']);
  assert.deepEqual(holdableIds(line, [KITE, LAMP], scene), ['kite', 'lamp']);
  assert.deepEqual(lightableIds(line, [KITE, LAMP], scene), ['lamp']);
  assert.deepEqual(openableIds(line, [KITE, DOOR], { ...scene, props: [{ prop: 'door', id: 'front', position: 'right' }] }), ['front']);
});

test("a prop's light: a change of the line (or of its scene's prop), unset leaves the prop as it was", () => {
  const lit = withPropLit(INHERITING, 'lamp', false);
  assert.deepEqual(lit.props, [{ id: 'lamp', lit: false }]);
  assert.equal(litOf(lit, 'lamp'), false);
  assert.equal('props' in withPropLit(lit, 'lamp', undefined), false);
  const moved: LineJson = { ...INHERITING, props: [{ id: 'lamp', motion: 'light', lit: true }] };
  assert.deepEqual(withPropLit(moved, 'lamp', undefined).props, [{ id: 'lamp', motion: 'light' }]);
  const opening = { ...OPENING, scene: { ...(OPENING.scene as object), props: [{ prop: 'lamp', position: 'right' }] } } as LineJson;
  assert.deepEqual((withPropLit(opening, 'lamp', false).scene as { props: unknown }).props, [{ prop: 'lamp', position: 'right', lit: false }]);
  assert.equal(withPropLit(INHERITING, 'lamp', undefined), INHERITING);
});
