import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stance } from '../../../src/domain/scenario/Stance.ts';

const spot = { character: 'ana', x: 500, y: 1000, height: 600, side: 1 as const };
const viewBox = { x: 0, y: 0, width: 100, height: 100 };

test('without a reach the box goes from the top of the view box down to the soles', () => {
  const box = Stance.of({ viewBox, feet: { x: 50, y: 100 } }).boxFor(spot);
  assert.deepEqual([box.x, box.y, box.width, box.height], [200, 400, 600, 600]);
  assert.equal(box.label, 'personagem ana');
});
test('a reach above the view box (a tall hat, a floating ghost) raises the top of the box', () => {
  const box = Stance.of({ viewBox, feet: { x: 50, y: 100 }, top: -20 }).boxFor(spot);
  assert.deepEqual([box.y, box.height], [400 - 120, 720]);
});
test('a reach below the view box top (a bald head) lowers it: the box is what is drawn', () => {
  const box = Stance.of({ viewBox, feet: { x: 50, y: 100 }, top: 10 }).boxFor(spot);
  assert.deepEqual([box.y, box.height], [460, 540]);
});

const head = { x: 30, y: 10, width: 40, height: 30 };
test('the head box goes across the head, from its top down to the chin', () => {
  const box = Stance.of({ viewBox, feet: { x: 50, y: 100 }, head }).headBoxFor(spot);
  assert.deepEqual([box.x, box.y, box.width, box.height], [500 - 20 * 6, 400 + 60, 240, 180]);
  assert.equal(box.label, 'cabeça de ana');
});
test('the head box goes up to the reach: a tall hat is part of the head', () => {
  const box = Stance.of({ viewBox, feet: { x: 50, y: 100 }, head, top: -20 }).headBoxFor(spot);
  assert.deepEqual([box.y, box.height], [400 - 120, 120 + 240]);
});
test('a character facing left has its head box mirrored around the feet', () => {
  const offCenter = { x: 50, y: 10, width: 40, height: 30 };
  const right = Stance.of({ viewBox, feet: { x: 50, y: 100 }, head: offCenter }).headBoxFor(spot);
  const left = Stance.of({ viewBox, feet: { x: 50, y: 100 }, head: offCenter }).headBoxFor({ ...spot, side: -1 });
  assert.deepEqual([right.x, right.width], [500, 240]);
  assert.deepEqual([left.x, left.width], [500 - 240, 240]);
});
test('the standard stance (the shared frame of the rigs) has a head in the upper part of the drawing', () => {
  const box = Stance.standard().headBoxFor(spot);
  // Cartoon heads are big: the head ends a little past the middle of the drawing.
  assert.ok(box.y > 400 && box.y + box.height < 400 + 600 * 0.55);
});
test('a rig without a declared head has the standard head, in the same place of its own view box', () => {
  const box = Stance.of({ viewBox, feet: { x: 50, y: 100 } }).headBoxFor(spot);
  const standard = Stance.standard().headBoxFor({ ...spot, height: 630 * 6 });
  assert.ok(box.y > 400 && box.y + box.height < 400 + 600 * 0.55);
  assert.ok(Math.abs(box.width / 600 - standard.width / (630 * 6)) < 0.1);
});

test('a rig point lands in video px, mirrored for a character facing left', () => {
  const stance = Stance.of({ viewBox: { x: 0, y: 0, width: 100, height: 100 }, feet: { x: 50, y: 100 } });
  assert.deepEqual(stance.pointFor({ character: 'a', x: 500, y: 800, height: 200, side: 1 }, { x: 80, y: 50 }), { x: 560, y: 700 });
  assert.deepEqual(stance.pointFor({ character: 'a', x: 500, y: 800, height: 200, side: -1 }, { x: 80, y: 50 }), { x: 440, y: 700 });
});
test('a hovering figure (a butterfly, a fish) ends at its lowest point: no empty air down to its ground point', () => {
  const stance = Stance.of({ viewBox, feet: { x: 50, y: 100 }, top: 40, bottom: 70 });
  const box = stance.boxFor(spot);
  assert.deepEqual([box.y, box.height], [640, 180]);
  assert.equal(stance.bottomFor(spot), 820);
  assert.equal(stance.hovers(), true);
  assert.equal(Stance.of({ viewBox, feet: { x: 50, y: 100 } }).bottomFor(spot), 1000, 'standing: the soles');
  assert.equal(Stance.of({ viewBox, feet: { x: 50, y: 100 } }).hovers(), false);
});

// A flyer drawn well above its ground point: the drawn bounds hang over the feet, off-centre to the right.
const flyer = { viewBox, feet: { x: 50, y: 100 }, top: 40, bottom: 70, cover: { x: 40, y: 40, width: 30, height: 30 } };
test('the cover is the drawn bounds on the spot: above the feet for a flyer, mirrored around them when it faces left', () => {
  const right = Stance.of(flyer).coverFor(spot);
  assert.deepEqual([right.x, right.y, right.width, right.height], [500 - 60, 640, 180, 180]);
  assert.equal(right.label, 'personagem ana');
  const left = Stance.of(flyer).coverFor({ ...spot, side: -1 });
  assert.deepEqual([left.x, left.width], [500 - 120, 180]);
});
test('without drawn bounds the cover is the whole box', () => {
  const stance = Stance.of({ viewBox, feet: { x: 50, y: 100 }, top: 40, bottom: 70 });
  const [cover, box] = [stance.coverFor(spot), stance.boxFor(spot)];
  assert.deepEqual([cover.x, cover.y, cover.width, cover.height], [box.x, box.y, box.width, box.height]);
});
