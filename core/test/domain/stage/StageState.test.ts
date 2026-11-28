import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageState } from '../../../src/domain/stage/StageState.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';

const WIDE = AspectRatio.of('16:9');
const FIELD: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'kite', id: 'k1', at: { of: 'nina' } }, { prop: 'ball', position: 'center' }] };
const stage = (scene: ScenarioScene = FIELD) => StageState.of(scene, WIDE);

test('beat changes edit, add and remove elements by id, keeping the rest', () => {
  const after = stage().apply({ props: [{ id: 'k1', colors: { main: '#ff0000' } }, { id: 'ball', remove: true }, { id: 'b2', prop: 'balloon', position: 'sky-left' }] }).toScene();
  assert.deepEqual(after.props, [{ prop: 'kite', id: 'k1', at: { of: 'nina' }, colors: { main: '#ff0000' } }, { id: 'b2', prop: 'balloon', position: 'sky-left' }]);
});
test('hold, give and throw pass a prop from hand to hand', () => {
  const given = stage().apply({ give: { from: 'nina', to: 'pino', prop: 'k1' } });
  assert.deepEqual(given.prop('k1')?.at, { of: 'pino' });
  const thrown = given.apply({ throw: { character: 'pino', prop: 'k1', to: 'nina' } });
  assert.deepEqual(thrown.prop('k1')?.at, { of: 'nina' });
  assert.deepEqual(stage().apply({ hold: { character: 'pino', prop: 'ball' } }).prop('ball')?.at, { of: 'pino', anchor: 'hand' });
});
test('a throw without a target lands on the ground ahead of the thrower', () => {
  const landed = stage().apply({ throw: { character: 'nina', prop: 'k1' } }).prop('k1');
  assert.equal(landed?.at, undefined);
  // nina stands at 0.28 of the width (two characters in 16:9) and faces right: 0.25 ahead, on the ground line (0.76)
  const { x, y } = landed?.position as { x: number; y: number };
  assert.ok(Math.abs(x - 0.53) < 1e-9 && Math.abs(y - 0.76) < 1e-9);
});
test('moves end where their path ends: exits remove, arcs land on the target, falls reach the ground', () => {
  assert.equal(stage().apply({ moves: [{ who: 'ball', path: 'exit-right' }] }).prop('ball'), undefined);
  assert.equal(stage().apply({ moves: [{ who: 'ball', path: 'arc', to: 'sky-center' }] }).prop('ball')?.position, 'sky-center');
  const fallen = stage({ ...FIELD, props: [{ prop: 'balloon', id: 'b', position: { x: 0.4, y: 0.2 } }] }).apply({ moves: [{ who: 'b', path: 'fall' }] });
  const ground = fallen.prop('b')?.position as { x: number; y: number };
  assert.ok(ground.x === 0.4 && Math.abs(ground.y - 0.76) < 1e-9);
  assert.deepEqual(stage().apply({ moves: [{ who: 'pino', path: 'exit-right' }] }).toScene().characters, [{ character: 'nina', position: 'left' }]);
});
test('lights, wind and open doors persist until changed', () => {
  const night = stage().apply({ lights: 'off', wind: { strength: 0.6, from: 'right' } }).apply({});
  assert.equal(night.toScene().lights, 'off'); assert.deepEqual(night.toScene().wind, { strength: 0.6, from: 'right' });
  assert.equal(night.apply({ wind: { strength: 0 } }).toScene().wind, undefined);
  const door = stage({ ...FIELD, props: [{ prop: 'door', position: 'far-left' }] }).apply({ open: { prop: 'door' } });
  assert.equal(door.prop('door')?.open, true);
});
test('missing, duplicate and position-named ids are problems, and the event is skipped', () => {
  const state = stage().apply({ moves: [{ who: 'ghost', path: 'fall' }] }).apply({ hold: { character: 'nina', prop: 'gone' } });
  assert.deepEqual(state.problems(), ['"ghost" não está em cena nesta fala', '"gone" não está em cena nesta fala']);
  assert.deepEqual(stage({ ...FIELD, props: [{ prop: 'kite', position: 'left' }, { prop: 'kite', position: 'right' }] }).problems(), ['id "kite" repetido em cena: dê um "id" diferente a cada um']);
  assert.deepEqual(stage({ ...FIELD, props: [{ prop: 'kite', id: 'nina', position: 'left' }] }).problems(), ['id "nina" repetido em cena: dê um "id" diferente a cada um']);
  assert.deepEqual(stage({ ...FIELD, props: [{ prop: 'kite', id: 'left', position: 'left' }] }).problems(), ['"left" é nome de posição: use outro id']);
  assert.deepEqual(stage().apply({ props: [{ id: 'new-one' }] }).problems(), ['"new-one" é novo e precisa de "prop" e "position" (ou "at")']);
  assert.deepEqual(stage().apply({ give: { from: 'pino', to: 'nina', prop: 'k1' } }).problems(), ['"k1" não está com pino']);
});

// Beyond the brief: the rest of the rules in the task text.

test('a scene without changes comes back as it was, with no keys added', () => {
  const plain: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }] };
  assert.deepEqual(StageState.of(plain, WIDE).apply({ moves: [{ who: 'nina', path: 'enter-left' }] }).toScene(), plain);
});
test('applyAll folds the lines in order, and the state tells each id its kind', () => {
  const state = stage({ ...FIELD, extras: [{ animal: 'cat', position: 'far-right' }] })
    .applyAll([{ hold: { character: 'pino', prop: 'ball' } }, { give: { from: 'pino', to: 'nina', prop: 'ball' } }]);
  assert.deepEqual(state.prop('ball')?.at, { of: 'nina' });
  assert.deepEqual([state.kindOf('nina'), state.kindOf('k1'), state.kindOf('cat'), state.kindOf('ghost')], ['character', 'prop', 'extra', undefined]);
  assert.deepEqual(state.extra('cat'), { animal: 'cat', position: 'far-right' });
  assert.deepEqual(state.problems(), []);
});
test('extras merge by id too, and a new extra needs an animal and a position', () => {
  const state = stage().apply({ extras: [{ id: 'bird', animal: 'bird', position: 'sky-right' }, { id: 'dog', animal: 'dog' }] })
    .apply({ extras: [{ id: 'bird', motion: 'fly' }, { id: 'ghost', remove: true }] });
  assert.deepEqual(state.extra('bird'), { id: 'bird', animal: 'bird', position: 'sky-right', motion: 'fly' });
  assert.deepEqual(state.problems(), ['"dog" é novo e precisa de "animal" e "position"', '"ghost" não está em cena nesta fala']);
});
test('a new element may not take an id already on stage or a position name', () => {
  const state = stage().apply({ props: [{ id: 'pino', prop: 'kite', position: 'left' }, { id: 'center', prop: 'kite', position: 'left' }] });
  assert.deepEqual(state.problems(), ['id "pino" repetido em cena: dê um "id" diferente a cada um', '"center" é nome de posição: use outro id']);
  assert.equal(state.toScene().props?.length, 2);
});
test('hold sets the prop on the hand in the same line, before give and throw', () => {
  const state = stage().apply({ hold: { character: 'pino', prop: 'ball' }, give: { from: 'pino', to: 'nina', prop: 'ball' } });
  assert.deepEqual(state.prop('ball')?.at, { of: 'nina' });
  assert.equal(state.prop('ball')?.position, undefined);
});
test('a moved prop drops its hold; arcs to a character are caught, to a prop land on its place', () => {
  const caught = stage().apply({ moves: [{ who: 'ball', path: 'bounce', to: 'pino' }] }).prop('ball');
  assert.deepEqual(caught, { prop: 'ball', at: { of: 'pino' } });
  assert.deepEqual(stage().apply({ moves: [{ who: 'k1', path: 'arc', to: 'ball' }] }).prop('k1'), { prop: 'kite', id: 'k1', position: 'center' });
  const along = stage().apply({ moves: [{ who: 'k1', path: 'points', points: [{ x: 0.1, y: 0.1 }, { x: 0.6, y: 0.3 }] }] }).prop('k1');
  assert.deepEqual(along, { prop: 'kite', id: 'k1', position: { x: 0.6, y: 0.3 } });
  const dropped = stage().apply({ moves: [{ who: 'k1', path: 'fall' }] }).prop('k1')?.position as { x: number; y: number };
  assert.ok(Math.abs(dropped.x - 0.28) < 1e-9 && Math.abs(dropped.y - 0.76) < 1e-9);
});
test('enter places the element on its target, or leaves it where it stands', () => {
  const entered = stage().apply({ moves: [{ who: 'pino', path: 'enter-right', to: 'center' }, { who: 'ball', path: 'enter-left' }] });
  assert.deepEqual(entered.toScene().characters[1], { character: 'pino', position: 'center' });
  assert.equal(entered.prop('ball')?.position, 'center');
  const far = stage().apply({ moves: [{ who: 'nina', path: 'enter-left', to: 'far-left' }] }).toScene().characters[0]?.position as { x: number; y: number };
  assert.ok(Math.abs(far.x - 0.1) < 1e-9 && Math.abs(far.y - 0.76) < 1e-9);
});
test('a give needs the prop in the giver\'s hand; unknown targets and throwers are problems', () => {
  const state = stage().apply({ throw: { character: 'ghost', prop: 'ball' } }).apply({ throw: { character: 'nina', prop: 'ball', to: 'moon' } })
    .apply({ moves: [{ who: 'ball', path: 'arc', to: 'moon' }] }).apply({ open: { prop: 'nina' } });
  assert.deepEqual(state.problems(), ['"ghost" não está em cena nesta fala', '"moon" não está em cena nesta fala', '"moon" não está em cena nesta fala', '"nina" não está em cena nesta fala']);
  assert.equal(state.prop('ball')?.position, 'center');
});
test('open with closed shuts the door again; point changes nothing', () => {
  const door = stage({ ...FIELD, props: [{ prop: 'door', position: 'far-left', open: true }] });
  assert.equal(door.apply({ open: { prop: 'door', closed: true } }).prop('door')?.open, false);
  assert.deepEqual(door.apply({ point: { character: 'nina', at: 'door' } }).toScene(), door.toScene());
});
test('too many characters never throw: the thrower is placed alone and faces by the x-half rule', () => {
  const crowd: ScenarioScene = { ...FIELD, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'center' }, { character: 'lia', position: 'right' }] };
  const landed = StageState.of(crowd, AspectRatio.of('9:16')).apply({ throw: { character: 'lia', prop: 'k1' } }).prop('k1')?.position as { x: number; y: number };
  // lia alone in 9:16 stands at 0.6 of the width, faces left: 0.25 behind, on the 9:16 ground line (0.685)
  assert.ok(Math.abs(landed.x - 0.35) < 1e-9 && Math.abs(landed.y - 0.685) < 1e-9);
});

// Review round 1.

test('editing the prop or animal of an element with no id keeps its identity', () => {
  const props = stage().apply({ props: [{ id: 'ball', prop: 'balloon' }] });
  assert.equal(props.kindOf('ball'), 'prop');
  assert.deepEqual(props.prop('ball'), { prop: 'balloon', position: 'center', id: 'ball' });
  const extras = stage({ ...FIELD, extras: [{ animal: 'cat', position: 'left' }] }).apply({ extras: [{ id: 'cat', animal: 'dog' }] });
  assert.equal(extras.kindOf('cat'), 'extra');
  assert.deepEqual(extras.extra('cat'), { animal: 'dog', position: 'left', id: 'cat' });
  assert.deepEqual([...props.problems(), ...extras.problems()], []);
});
test('a character who leaves takes the props they hold; later uses of them are problems', () => {
  const gone = stage().apply({ moves: [{ who: 'nina', path: 'exit-left' }] });
  assert.equal(gone.prop('k1'), undefined);
  assert.equal(gone.prop('ball')?.position, 'center');
  assert.deepEqual(gone.apply({ moves: [{ who: 'k1', path: 'fall' }] }).problems(), ['"k1" não está em cena nesta fala']);
});
test('an edit keeps one place at a time: a position drops the hold, a hold drops the position', () => {
  const state = stage().apply({ props: [{ id: 'k1', position: 'right' }, { id: 'ball', at: { of: 'pino' } }] });
  assert.deepEqual(state.prop('k1'), { prop: 'kite', id: 'k1', position: 'right' });
  assert.deepEqual(state.prop('ball'), { prop: 'ball', at: { of: 'pino' } });
});
test('a character on a named position is on the ground: a fall keeps it there; one in the air lands', () => {
  const tall = StageState.of(FIELD, AspectRatio.of('9:16'));
  assert.deepEqual(tall.apply({ moves: [{ who: 'pino', path: 'fall' }] }).toScene().characters, FIELD.characters);
  const flying = stage({ ...FIELD, characters: [{ character: 'nina', position: { x: 0.4, y: 0.3 } }] }).apply({ moves: [{ who: 'nina', path: 'fall' }] });
  const landed = flying.toScene().characters[0]?.position as { x: number; y: number };
  assert.ok(Math.abs(landed.x - 0.4) < 1e-9 && Math.abs(landed.y - 0.76) < 1e-9);
});
