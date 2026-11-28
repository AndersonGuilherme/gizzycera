import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ElementPlacement } from '../../../src/domain/stage/ElementPlacement.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const WIDE = AspectRatio.of('16:9');
const TALL = AspectRatio.of('9:16');

test('named positions stand on the ground; sky positions float; points are fractions of the frame', () => {
  assert.deepEqual(ElementPlacement.pointOf('center', WIDE), { x: 960, y: 820.8 });
  assert.deepEqual(ElementPlacement.pointOf('far-left', TALL), { x: 108, y: 1315.2 });
  assert.deepEqual(ElementPlacement.pointOf('sky-center', WIDE), { x: 960, y: 216 });
  assert.deepEqual(ElementPlacement.pointOf({ x: 0.5, y: 0.5 }, WIDE), { x: 960, y: 540 });
  assert.deepEqual(ElementPlacement.placeOf({ x: 960, y: 540 }, WIDE), { x: 0.5, y: 0.5 });
});

test('a drawn person is the solo spot height times the body share', () => {
  assert.ok(Math.abs(ElementPlacement.characterHeight(WIDE) - 691.2 * (553 / 630)) < 1e-6);
});

test('an extra stands on its place, faces its direction, scaled from the solo spot', () => {
  const spot = ElementPlacement.extraSpot({ animal: 'cat', position: 'far-right', scale: 0.5, direction: 'left' }, 'cat', WIDE);
  assert.deepEqual(spot, { character: 'cat', x: 1728, y: 820.8, height: 345.6, side: -1 });
});

test('without a direction an extra faces the middle of the frame', () => {
  assert.equal(ElementPlacement.extraSpot({ animal: 'cat', position: 'left' }, 'cat', WIDE).side, 1);
  assert.equal(ElementPlacement.extraSpot({ animal: 'cat', position: 'right' }, 'cat', WIDE).side, -1);
});
