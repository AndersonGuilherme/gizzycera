import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRIP, TIP, TOUCH_PROPS } from '../../src/domain/stage/ElementFacts.ts';
import { propAsset } from '../../src/presentation/props/propLibrary.ts';

// Task 7: a prop one touches with (a flower, a feather…) touches by its tip; the ones not drawn yet are skipped.
const drawn = TOUCH_PROPS.flatMap((id) => propAsset(id) ?? []);

test('the flower is drawn, so at least one touch prop is checked', () => {
  assert.ok(drawn.some(({ id }) => id === 'flower'));
});

for (const prop of drawn) {
  test(`${prop.id} can be held and has a tip inside its drawing`, () => {
    const [grip, tip] = [prop.anchors[GRIP], prop.anchors[TIP]];
    assert.ok(grip !== undefined, 'grip');
    assert.ok(tip !== undefined, 'tip');
    const { x, y, width, height } = prop.viewBox;
    assert.ok(tip.x >= x && tip.x <= x + width && tip.y >= y && tip.y <= y + height, JSON.stringify(tip));
    assert.notDeepEqual(tip, grip);
  });
}

test('the flower touches by its head, above the grip', () => {
  assert.deepEqual(propAsset('flower')!.anchors[TIP], { x: 32, y: 22 });
});
