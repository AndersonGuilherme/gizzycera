import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Box } from '../../../src/domain/layout/Box.ts';
import { ElementBoxes } from '../../../src/domain/stage/ElementBoxes.ts';
import type { PlacedExtra, PlacedProp, StageView } from '../../../src/domain/stage/StageView.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

const placed = (id: string, extra: Partial<PlacedProp> = {}): PlacedProp => ({
  id, prop: id, ground: { x: 500, y: 800 }, height: 200, layer: 'front', colors: {}, open: 0, lit: 1, moving: false, travelSeconds: 0, ...extra,
});
const viewOf = (props: readonly PlacedProp[], extras: readonly PlacedExtra[] = []): StageView => ({
  props, extras, shifts: [], pointing: [], reaches: [], fronts: [], front: [], responses: [], pops: [], wind: { strength: 0, side: 1 }, blowing: { strength: 0, seconds: 0 }, darkness: 0,
});
// F2: Box keeps its label and rectangle in #private fields, which deepEqual does not see; read them through the getters.
const rectangle = (box: Box) => ({ x: box.x, y: box.y, width: box.width, height: box.height });

test('a prop box is its frame rectangle on its ground point; a held prop says so', () => {
  const boxes = ElementBoxes.of(viewOf([placed('ball'), placed('kite', { heldBy: 'nina' })]), new FakeSceneLibrary());
  const [ball, kite] = boxes;
  assert.equal(ball!.box.label, 'objeto ball');
  assert.deepEqual(rectangle(ball!.box), { x: 400, y: 600, width: 200, height: 200 });
  assert.deepEqual({ id: ball!.id, front: ball!.front, held: ball!.held }, { id: 'ball', front: true, held: false });
  assert.equal(kite!.held, true);
});

test('a prop behind the characters is not in front; an unknown prop has no box', () => {
  const boxes = ElementBoxes.of(viewOf([placed('door', { layer: 'behind' }), placed('ghost')]), new FakeSceneLibrary());
  assert.deepEqual(boxes.map(({ id, front }) => ({ id, front })), [{ id: 'door', front: false }]);
});

test("an animal's box is its rig's stance on its spot; without a stance it has none", () => {
  const extra: PlacedExtra = { id: 'mimi', animal: 'cat', spot: { character: 'mimi', x: 300, y: 900, height: 150, side: 1 }, colors: {}, moving: false };
  const stance = { viewBox: { x: 0, y: 0, width: 100, height: 100 }, feet: { x: 50, y: 100 } };
  const [cat] = ElementBoxes.of(viewOf([], [extra]), new FakeSceneLibrary(), () => stance);
  assert.equal(cat!.box.label, 'animal mimi');
  assert.deepEqual(rectangle(cat!.box), { x: 225, y: 750, width: 150, height: 150 });
  assert.deepEqual({ front: cat!.front, held: cat!.held }, { front: true, held: false });
  assert.deepEqual(ElementBoxes.of(viewOf([], [extra]), new FakeSceneLibrary()), []);
});

test("an animal's cover is its rig's drawn bounds on its spot (what hides a face or a text); its box, the shot's subject, stays the stance", () => {
  const extra: PlacedExtra = { id: 'fly', animal: 'cat', spot: { character: 'fly', x: 300, y: 900, height: 100, side: 1 }, colors: {}, moving: false };
  const stance = { viewBox: { x: 0, y: 0, width: 100, height: 100 }, feet: { x: 50, y: 100 }, bottom: 70, cover: { x: 40, y: 20, width: 30, height: 50 } };
  const [fly] = ElementBoxes.of(viewOf([], [extra]), new FakeSceneLibrary(), () => stance);
  assert.equal(fly!.cover.label, 'animal fly');
  assert.deepEqual(rectangle(fly!.cover), { x: 290, y: 820, width: 30, height: 50 });
  assert.deepEqual(rectangle(fly!.box), { x: 250, y: 800, width: 100, height: 70 });
});

test("a prop's cover is its box", () => {
  const [umbrella] = ElementBoxes.of(viewOf([placed('umbrella')]), new FakeSceneLibrary());
  assert.deepEqual(rectangle(umbrella!.cover), rectangle(umbrella!.box));
});

test('a prop with a declared cover is judged by that cover only (an umbrella by its canopy, not its shaft)', () => {
  const [umbrella] = ElementBoxes.of(viewOf([placed('umbrella', { heldBy: 'nina' })]), new FakeSceneLibrary());
  assert.deepEqual(rectangle(umbrella!.box), { x: 400, y: 600, width: 200, height: 60 });
  // the frame edges judge all it draws, shaft and handle included
  assert.equal(umbrella!.drawing.label, 'objeto umbrella');
  assert.deepEqual(rectangle(umbrella!.drawing), { x: 400, y: 600, width: 200, height: 200 });
});
