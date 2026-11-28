import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { AnchorResolver, StageContext, StageView } from '../../../src/domain/stage/StageView.ts';
import { ElementPlacement } from '../../../src/domain/stage/ElementPlacement.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

const WIDE = AspectRatio.of('16:9');
const HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 600, y: 600 } : character === 'pino' ? { x: 1300, y: 600 } : undefined);
const context = (extra: Partial<StageContext> = {}): StageContext => ({ aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), anchorOf: HANDS, ...extra });
const BASE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }], props: [{ prop: 'ball', position: 'center' }] };
const frames = (events: StageEventJson[], extra?: Partial<StageContext>) => StageFrames.of({ base: BASE, events }, context(extra));
const ball = (view: StageView) => view.props.find(({ id }) => id === 'ball')!;

test('an entrance starts off screen and ends on the prop\'s place, at a safe speed', () => {
  const entering = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'enter-left' }] } }]);
  const [move] = entering.moves();
  assert.ok(ball(entering.at(0)).ground.x < 0);
  assert.deepEqual(ball(entering.at(move!.frames)).ground, ElementPlacement.pointOf('center', WIDE));
  assert.equal(ball(entering.at(move!.frames + 1)).moving, false);
});
test('a duration asked too short is stretched to the safe minimum, and gentle motion takes twice as long', () => {
  const asked = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right', duration: 0.2 }] } }]);
  assert.ok(asked.moves()[0]!.frames >= Math.round(asked.moves()[0]!.minimum * 30));
  const gentle = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }], { motion: 'gentle' });
  const standard = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }]);
  assert.ok(Math.abs(gentle.moves()[0]!.frames - 2 * standard.moves()[0]!.frames) <= 1);
});
test('a held prop hangs from the holder\'s hand by its grip; a throw flies above both hands and lands in the other', () => {
  const held = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 30, changes: { throw: { character: 'nina', prop: 'ball', to: 'pino' } } }]);
  assert.equal(ball(held.at(10)).heldBy, 'nina');
  const flight = held.moves().find(({ kind }) => kind === 'throw')!;
  assert.ok(ball(held.at(30 + Math.round(flight.frames / 2))).ground.y < 600);
  assert.equal(ball(held.at(30 + flight.frames + 1)).heldBy, 'pino');
});
test('a move keeps going over later events, and an event for a missing id is skipped without throwing', () => {
  const crossing = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }, { frame: 5, changes: { moves: [{ who: 'ghost', path: 'fall' }], lights: 'dim' } }]);
  assert.equal(ball(crossing.at(10)).moving, true);
  assert.doesNotThrow(() => crossing.at(20));
});
test('lights darken over 0.8 s; wind ramps in over 1.5 s and gentle motion halves it', () => {
  const night = frames([{ frame: 0, changes: { lights: 'off', wind: { strength: 1, from: 'right' } } }]);
  assert.equal(night.at(0).darkness, 0); assert.equal(night.at(24).darkness, 0.55);
  assert.deepEqual(night.at(45).wind, { strength: 1, side: -1 });
  assert.deepEqual(frames([{ frame: 0, changes: { wind: { strength: 1 } } }], { motion: 'gentle' }).at(45).wind, { strength: 0.5, side: 1 });
});
test('a track with no events shows the base scene as it is (old props, previews)', () => {
  const still = frames([]);
  assert.deepEqual(ball(still.at(0)).ground, ElementPlacement.pointOf('center', WIDE));
  assert.deepEqual(still.at(0).shifts, []); assert.equal(still.at(0).darkness, 0);
});
test('pointing faces the target for 2 s', () => {
  const pointing = frames([{ frame: 0, changes: { point: { character: 'pino', at: 'ball' } } }]);
  assert.deepEqual(pointing.at(10).pointing, [{ character: 'pino', side: -1 }]);
  assert.deepEqual(pointing.at(61).pointing, []);
});

// Carry-overs from earlier tasks (F8, F11, F27, zero-length moves, hand starts).
const GRIP_AT_NINA = { x: 600, y: 600 + ElementPlacement.characterHeight(WIDE) * 0.2 * 0.5 };
const near = (point: { x: number; y: number }, expected: { x: number; y: number }) =>
  assert.ok(Math.hypot(point.x - expected.x, point.y - expected.y) < 1e-6, `${JSON.stringify(point)} ≠ ${JSON.stringify(expected)}`);

test('a path the engine refuses (an arc with no target) and a move of zero length plan nothing and never throw', () => {
  const refused = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'arc' }, { who: 'ball', path: 'points', points: [{ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }] }] } }]);
  assert.deepEqual(refused.moves(), []);
  assert.equal(ball(refused.at(5)).moving, false);
  const still = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'enter-left', to: 'center' }, { who: 'nina', path: 'fall' }] } }]);
  assert.equal(still.moves().length, 1);
  assert.ok(still.moves().every(({ frames: length, minimum }) => Number.isFinite(minimum) && length > 0));
});
test('a planned move carries its easing and its length in frame widths', () => {
  const [move] = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-left', easing: 'soft' }] } }]).moves();
  assert.equal(move!.easing, 'soft'); assert.equal(move!.kind, 'travel');
  assert.ok(Math.abs(move!.distance - (0.5 + 0.15)) < 1e-9);
});
test('a hold and a throw in the same line start the throw from the hand', () => {
  const tossed = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' }, throw: { character: 'nina', prop: 'ball', to: 'pino' } } }]);
  const flight = tossed.moves()[0]!;
  near(flight.path.start(), GRIP_AT_NINA);
  near(ball(tossed.at(0)).ground, GRIP_AT_NINA);
});
test('a give arcs from the giver\'s hand to the receiver\'s', () => {
  const given = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 10, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' } } }]);
  const flight = given.moves()[0]!;
  assert.equal(flight.kind, 'travel'); assert.equal(flight.start, 10);
  near(flight.path.start(), GRIP_AT_NINA);
  near(flight.path.end(), { x: 1300, y: GRIP_AT_NINA.y });
  assert.equal(ball(given.at(10 + flight.frames)).heldBy, 'pino');
});
test('a held prop falls from the hand and rests where it landed', () => {
  const dropped = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 10, changes: { moves: [{ who: 'ball', path: 'fall' }] } }]);
  const flight = dropped.moves()[0]!;
  near(flight.path.start(), GRIP_AT_NINA);
  const landed = ball(dropped.at(10 + flight.frames + 5));
  assert.equal(landed.heldBy, undefined);
  near(landed.ground, flight.path.end());
});
test('an exiting prop is drawn until it is off screen, then it is gone', () => {
  const leaving = frames([{ frame: 0, changes: { moves: [{ who: 'ball', path: 'exit-right' }] } }]);
  const flight = leaving.moves()[0]!;
  assert.equal(ball(leaving.at(flight.frames - 1)).moving, true);
  assert.equal(leaving.at(flight.frames).props.length, 0);
});
test('a character who moves shows up in the shifts, and a rejected event leaves the view as it was', () => {
  const walking = frames([{ frame: 0, changes: { moves: [{ who: 'nina', path: 'points', points: [{ x: 0.28, y: 0.76 }, { x: 0.4, y: 0.76 }] }] } }]);
  const flight = walking.moves()[0]!;
  assert.deepEqual(walking.at(flight.frames + 1).shifts, [{ character: 'nina', feet: { x: 0.4 * 1920, y: 0.76 * 1080 }, moving: false }]);
  assert.equal(walking.at(1).shifts[0]!.moving, true);
  const rejected = frames([{ frame: 0, changes: { give: { from: 'nina', to: 'pino', prop: 'ball' }, point: { character: 'ghost', at: 'ball' } } }]);
  assert.deepEqual(rejected.moves(), []); assert.deepEqual(rejected.at(5).pointing, []);
  assert.deepEqual(ball(rejected.at(5)).ground, ElementPlacement.pointOf('center', WIDE));
});
test('props get their size, colours and layer from the library; a lamp goes dark only when the lights are off', () => {
  const scene: ScenarioScene = { ...BASE, props: [{ prop: 'ball', position: 'center', scale: 2, colors: { main: '#000000' } }, { prop: 'door', position: 'far-left', layer: 'front' }, { prop: 'mystery', position: 'left' }] };
  const view = StageFrames.of({ base: scene, events: [{ frame: 0, changes: { lights: 'off', open: { prop: 'door' } } }] }, context()).at(30);
  assert.equal(view.props.length, 2);
  assert.ok(Math.abs(ball(view).height - ElementPlacement.characterHeight(WIDE) * 0.2 * 2) < 1e-9);
  assert.deepEqual(ball(view).colors, { main: '#000000' }); assert.equal(ball(view).lit, false);
  const door = view.props.find(({ id }) => id === 'door')!;
  assert.equal(door.layer, 'front'); assert.equal(door.open, 1);
});
test('extras stand on their spot and walk along their moves', () => {
  const scene: ScenarioScene = { ...BASE, extras: [{ animal: 'cat', position: 'far-right' }] };
  const view = StageFrames.of({ base: scene, events: [{ frame: 0, changes: { moves: [{ who: 'cat', path: 'exit-right' }] } }] }, context());
  assert.equal(view.at(0).extras[0]!.spot.x, 0.9 * 1920);
  assert.equal(view.at(1).extras[0]!.moving, true);
  assert.equal(StageFrames.of({ base: scene, events: [] }, context()).at(0).extras[0]!.moving, false);
});
test('a character who walks off carries the prop in hand along, and both are gone at the end', () => {
  const leaving = frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'ball' } } }, { frame: 10, changes: { moves: [{ who: 'nina', path: 'exit-left' }] } }]);
  const walk = leaving.moves()[0]!;
  const halfway = leaving.at(10 + Math.round(walk.frames / 2));
  const nina = halfway.shifts.find(({ character }) => character === 'nina')!;
  assert.equal(nina.moving, true);
  near(ball(halfway).ground, { x: GRIP_AT_NINA.x + nina.feet.x - 0.28 * 1920, y: GRIP_AT_NINA.y });
  const after = leaving.at(10 + walk.frames);
  assert.equal(after.props.length, 0);
  assert.ok(after.shifts.find(({ character }) => character === 'nina')!.feet.x < 0);
});
