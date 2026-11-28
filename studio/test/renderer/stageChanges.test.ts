import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  awayIdsAt, filled, firstMove, handsOn, holdableIds, lightableIds, litChoiceOf, litOf, movableIds, movesOf, onPath, openableIds, stageElementsOf, stageSceneAt, standingOf, whoFor,
  withMove, withoutMove, withPropLit, withStageField,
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

test('only characters with hands hold, give and throw: an animal cast member points but holds nothing', () => {
  const scene = { type: 'scenario', characters: [{ character: 'nina', position: 'left' }, { character: 'miau', position: 'right' }, { character: 'narrator', position: 'center' }] };
  const cast = [{ id: 'nina', name: 'Nina', body: true, hands: true }, { id: 'miau', name: 'Miau', body: true, hands: false }, { id: 'narrator', name: 'Narrador', body: false, hands: false }];
  assert.deepEqual(handsOn({ ...OPENING, scene }, scene, cast), ['nina']);
  const lists = { hands: ['nina'], characters: ['nina', 'miau'], holdable: ['kite'], targets: ['center', 'kite'] };
  assert.deepEqual(filled('hold', { character: 'nina' }, lists), { character: 'nina', prop: 'kite' });
  // with nobody else with hands, a give has no receiver to offer (the check then says what is missing)
  assert.deepEqual(filled('give', { from: 'nina' }, lists), { from: 'nina', prop: 'kite' });
  assert.deepEqual(filled('give', { from: 'nina' }, { ...lists, hands: ['nina', 'pino'] }), { from: 'nina', to: 'pino', prop: 'kite' });
  // a throw's target may stay empty; a point's must not
  assert.deepEqual(filled('throw', { character: 'nina' }, lists), { character: 'nina', prop: 'kite' });
  assert.deepEqual(filled('point', { character: 'miau' }, lists), { character: 'miau', at: 'center' });
});

test('what went off screen (exit-*) on an earlier line is not on stage; an entrance brings it back', () => {
  const opening: LineJson = { ...OPENING, scene: { ...(OPENING.scene as object), characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'kite', position: 'left' }, { prop: 'ball', position: 'center' }] }, moves: [{ who: 'ball', path: 'exit-right' }] };
  const lines: LineJson[] = [opening, { ...INHERITING, moves: [{ who: 'nina', path: 'exit-left' }, { who: 'ball', path: 'enter-left' }] }, { ...INHERITING, id: '03' }];
  assert.deepEqual(stageElementsOf(INHERITING, stageSceneAt(lines, 1)).map(({ id }) => id), ['kite']);
  const third = stageSceneAt(lines, 2);
  assert.deepEqual(stageElementsOf(INHERITING, third), [{ kind: 'prop', id: 'kite', libraryId: 'kite' }, { kind: 'prop', id: 'ball', libraryId: 'ball' }]);
  assert.deepEqual(third?.characters, []);
  // the line's own exit fires at its start: what leaves now can still be moved on it
  assert.deepEqual(movableIds(opening, undefined, [{ id: 'nina', name: 'Nina', body: true }]), ['kite', 'ball', 'nina']);
});

test('what left the stage is offered again only to an entrance (enter-*)', () => {
  const opening: LineJson = { ...OPENING, scene: { ...(OPENING.scene as object), characters: [{ character: 'nina', position: 'left' }], props: [{ prop: 'kite', position: 'left' }, { prop: 'ball', position: 'center' }] }, moves: [{ who: 'ball', path: 'exit-right' }] };
  const lines: LineJson[] = [opening, { ...INHERITING, moves: [{ who: 'nina', path: 'exit-left' }] }, { ...INHERITING, id: '03' }];
  assert.deepEqual(awayIdsAt(lines, 0), []);
  assert.deepEqual(awayIdsAt(lines, 1), ['ball']);
  assert.deepEqual(awayIdsAt(lines, 2), ['ball', 'nina']);
  const movable = ['kite'];
  assert.deepEqual(whoFor('enter-left', movable, ['ball', 'nina']), ['kite', 'ball', 'nina']);
  assert.deepEqual(whoFor('arc', movable, ['ball', 'nina']), ['kite']);
  // a new move: something on stage on an arc; with all on stage already moving, an entrance of what left
  assert.deepEqual(firstMove(movable, ['ball'], []), { who: 'kite', path: 'arc', to: 'center' });
  assert.deepEqual(firstMove(movable, ['ball'], ['kite']), { who: 'ball', path: 'enter-left' });
  assert.equal(firstMove(movable, [], ['kite']), undefined);
});

test('another path keeps the target where it aims, gives one where it must, drops it where it has none', () => {
  assert.deepEqual(onPath({ who: 'kite', path: 'fall' }, 'arc'), { who: 'kite', path: 'arc', to: 'center' });
  assert.deepEqual(onPath({ who: 'kite', path: 'arc', to: 'sky-left' }, 'bounce'), { who: 'kite', path: 'bounce', to: 'sky-left' });
  assert.deepEqual(onPath({ who: 'kite', path: 'fall' }, 'enter-left'), { who: 'kite', path: 'enter-left' });
  assert.deepEqual(onPath({ who: 'kite', path: 'arc', to: 'left', duration: 2 }, 'exit-right'), { who: 'kite', path: 'exit-right', duration: 2 });
});

test('a duration against the checked minimum: automatic, stale while the check saw another aim, safe or below', () => {
  const checked = [{ line: 1, who: 'kite', path: 'arc', to: 'sky-center', seconds: 1.6 }];
  const move = { who: 'kite', path: 'arc', to: 'sky-center' };
  assert.deepEqual(standingOf(checked, 1, move), { state: 'safe', seconds: 1.6 });
  assert.deepEqual(standingOf(checked, 1, { ...move, duration: 0.2 }), { state: 'below', seconds: 1.6 });
  assert.deepEqual(standingOf(checked, 1, { ...move, duration: 1.6 }), { state: 'safe', seconds: 1.6 });
  assert.deepEqual(standingOf(checked, 1, { ...move, to: 'sky-left', duration: 0.2 }), { state: 'pending' });
  assert.deepEqual(standingOf(checked, 1, { ...move, path: 'bounce' }), { state: 'pending' });
  assert.deepEqual(standingOf(checked, 0, move), { state: 'automatic' });
});

test("a prop's light as a choice: lit, put out, or left", () => {
  assert.equal(litChoiceOf(INHERITING, 'lamp'), 'unset');
  assert.equal(litChoiceOf(withPropLit(INHERITING, 'lamp', true), 'lamp'), 'on');
  assert.equal(litChoiceOf(withPropLit(INHERITING, 'lamp', false), 'lamp'), 'off');
});
