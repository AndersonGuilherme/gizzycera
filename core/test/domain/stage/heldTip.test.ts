import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tiltToward, tipOffset } from '../../../src/domain/stage/heldTip.ts';
import { ElementPlacement } from '../../../src/domain/stage/ElementPlacement.ts';
import type { Where } from '../../../src/domain/stage/stagePixels.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { propAsset } from '../../../src/presentation/props/propLibrary.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Task 7: the vector from a held prop's grip to its tip, as the props layer draws it.
const WIDE = AspectRatio.of('16:9');
const FAKE = new FakeSceneLibrary();
const facts = { prop: (id: string) => (id === 'flower' ? propAsset('flower') : FAKE.prop(id)), animal: (id: string) => FAKE.animal(id) };
const where = { context: { aspect: WIDE, facts } } as unknown as Where;
const FLOWER = { prop: 'flower', id: 'rose', at: { of: 'nina' } };
// The flower is 0.2 of a person tall in a 100-unit view box: tip (32, 22), grip (32, 90), pivot = ground (32, 99).
const scale = (0.2 * ElementPlacement.characterHeight(WIDE)) / 100;
const close = (actual: { x: number; y: number }, expected: { x: number; y: number }) =>
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) < 1e-9, `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);

test('upright, the flower\'s tip is straight above its grip by 68 units, scaled to its height and scale', () => {
  close(tipOffset(where, FLOWER)!, { x: 0, y: -68 * scale });
  close(tipOffset(where, { ...FLOWER, scale: 2 })!, { x: 0, y: -136 * scale });
});

test('a lean turns the tip around the pivot (the ground), and facing left mirrors it around the grip', () => {
  const rad = (10 * Math.PI) / 180;
  const leaned = { x: -(-77) * Math.sin(rad) * scale, y: (-77 * Math.cos(rad) + 9) * scale };
  close(tipOffset(where, FLOWER, { side: 1, lean: 10 })!, leaned);
  close(tipOffset(where, FLOWER, { side: -1, lean: 10 })!, { x: -leaned.x, y: leaned.y });
});

test('a prop without a tip (the ball) has no offset: the hand touches', () => {
  assert.equal(tipOffset(where, { prop: 'ball', id: 'toy' }), undefined);
});

test('a tilt turns the whole offset clockwise around the grip, after the mirror', () => {
  const length = 68 * scale;
  close(tipOffset(where, FLOWER, { side: 1, lean: 0, tilt: 45 })!, { x: length * Math.SQRT1_2, y: -length * Math.SQRT1_2 });
  close(tipOffset(where, FLOWER, { side: -1, lean: 0, tilt: -45 })!, { x: -length * Math.SQRT1_2, y: -length * Math.SQRT1_2 });
});

test('the tilt toward an anchor follows the way from the shoulder, at most 45° from upright', () => {
  const shoulder = { x: 0, y: 0 };
  assert.equal(tiltToward(shoulder, { x: 200, y: -100 }), 45);
  assert.equal(tiltToward(shoulder, { x: -200, y: 0 }), -45);
  assert.ok(Math.abs(tiltToward(shoulder, { x: 100, y: -300 }) - (Math.atan2(100, 300) * 180) / Math.PI) < 1e-9);
  assert.equal(tiltToward(shoulder, { x: 0, y: -100 }), 0);
});

// Final review: below the shoulder the way's angle passes ±180° as the anchor crosses under it; the tilt keeps the side
// the holder faces instead of jumping from +45° to −45° in one frame.
test('an anchor below the shoulder crossing under it keeps the facing side\'s tilt: no ±45° jump', () => {
  const shoulder = { x: 0, y: 0 };
  for (const side of [1, -1] as const) {
    const tilts = [-3, -1, 0, 1, 3].map((x) => tiltToward(shoulder, { x, y: 80 }, side));
    assert.deepEqual(tilts, Array(5).fill(side * 45), `facing ${side}: ${tilts}`);
  }
  assert.equal(tiltToward(shoulder, { x: -100, y: -300 }, 1), (Math.atan2(-100, 300) * 180) / Math.PI, 'above: the way itself');
});
