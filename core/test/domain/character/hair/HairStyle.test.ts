import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HAIRS, HairStyle } from '../../../../src/domain/character/hair/HairStyle.ts';
import { HeadProfile } from '../../../../src/domain/character/HeadProfile.ts';
import { HEAD_SHAPES } from '../../../../src/domain/character/HeadShape.ts';
import { covers, onEveryHead, EYES_AND_BROWS, pointsOf } from '../headGeometry.ts';

const front = (hair: (typeof HAIRS)[number], shape: (typeof HEAD_SHAPES)[number]) =>
  HairStyle.parts(hair, shape).filter(({ layer }) => layer === 'front');

test('the Gizzy hair styles, bald first, short by default', () => {
  assert.deepEqual(HAIRS, ['bald', 'short', 'long', 'curly', 'afro', 'braids', 'bun', 'ponytail', 'mohawk', 'tonsure']);
  assert.equal(HairStyle.DEFAULT, 'short');
  assert.deepEqual(HairStyle.parts('bald', 'round'), []);
});

test('no hair over the face: the eyes and brows stay free on every head shape', () => {
  for (const [hair, shape] of onEveryHead(HAIRS)) {
    const parts = front(hair, shape);
    EYES_AND_BROWS.forEach((point) => assert.ok(!covers(parts, point), `${hair} on ${shape} covers (${point.x}, ${point.y})`));
  }
});

test('every hair but bald and the tonsure covers the top of the head', () => {
  for (const [hair, shape] of onEveryHead(HAIRS.filter((name) => name !== 'bald' && name !== 'tonsure'))) {
    const top = HeadProfile.of(shape).top();
    assert.ok(covers(front(hair, shape), { x: 0, y: top + 6 }), `${hair} on ${shape}`);
  }
});

// The Task 17 short hair was one fixed path: on the narrow oval head it stuck out at the sides.
test('the hair hugs the head shape: the cap stays close to the outline, it does not overhang the oval', () => {
  for (const shape of HEAD_SHAPES) {
    const profile = HeadProfile.of(shape);
    const cap = pointsOf(front('short', shape));
    cap.forEach(({ x, y }) => {
      const angle = (Math.atan2(y, x) * 180) / Math.PI;
      assert.ok(Math.hypot(x, y) - profile.radiusAt(angle) <= 12, `${shape}: (${x.toFixed(0)}, ${y.toFixed(0)}) too far from the head`);
    });
  }
  const widest = (shape: (typeof HEAD_SHAPES)[number]) => Math.max(...pointsOf(front('short', shape)).map(({ x }) => Math.abs(x)));
  assert.ok(widest('oval') < widest('round') - 6, `oval ${widest('oval')} vs round ${widest('round')}`);
  const highest = (shape: (typeof HEAD_SHAPES)[number]) => Math.min(...pointsOf(front('short', shape)).map(({ y }) => y));
  assert.ok(highest('oval') < highest('round') - 6, 'and reaches the top of the taller oval');
});

test('long hair, braids and ponytails hang behind the head; buns sit on top', () => {
  const lowest = (hair: (typeof HAIRS)[number]) => Math.max(...pointsOf(HairStyle.parts(hair, 'round').filter(({ layer }) => layer === 'back')).map(({ y }) => y));
  for (const hair of ['long', 'braids', 'ponytail'] as const) assert.ok(lowest(hair) > 130, hair);
  const bun = HairStyle.parts('bun', 'oval').filter(({ layer }) => layer === 'back');
  assert.ok(Math.max(...pointsOf(bun).map(({ y }) => y)) < HeadProfile.of('oval').top() + 20);
  assert.ok(HairStyle.parts('bun', 'round').some(({ role }) => role === 'tie'));
});

test('the parts are built once per hair and head shape', () => {
  assert.equal(HairStyle.parts('afro', 'bean'), HairStyle.parts('afro', 'bean'));
  assert.notEqual(HairStyle.parts('afro', 'bean'), HairStyle.parts('afro', 'oval'));
});

// A friar's tonsure (Bologna, 1250): the crown shaved bare, a ring of short hair round the head above the ears.
test('the tonsure is a ring of hair round a bare crown, on every head shape', () => {
  for (const shape of HEAD_SHAPES) {
    const profile = HeadProfile.of(shape);
    const ring = front('tonsure', shape).filter(({ role }) => role === 'hair');
    const shaved = front('tonsure', shape).filter(({ role }) => role === 'shadow');
    const top = profile.top();
    assert.ok(!covers(ring, { x: 0, y: top + 6 }), `${shape}: the crown stays bare of hair`);
    assert.ok(covers(shaved, { x: 0, y: top + 6 }), `${shape}: the crown is shaved (a faint stubble shadow)`);
    assert.ok(!covers(ring, { x: profile.halfWidthAt(top * 0.85) * 0.5, y: top * 0.85 }), `${shape}: the bare crown is wide`);
    assert.ok(covers(ring, { x: 0, y: top * 0.66 }), `${shape}: the ring crosses the forehead`);
    [-20, -160].forEach((angle) => assert.ok(covers(ring, profile.at(angle, -3)), `${shape}: the ring runs down the side at ${angle}°`));
  }
  assert.ok(HairStyle.parts('tonsure', 'round').every(({ layer }) => layer === 'front'));
  assert.deepEqual(HairStyle.parts('tonsure', 'round').map(({ role }) => role), ['shadow', 'hair'], 'the shadow drawn first, the ring over it');
});
