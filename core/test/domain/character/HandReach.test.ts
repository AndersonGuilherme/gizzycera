import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArmGeometry } from '../../../src/domain/character/ArmGeometry.ts';
import { HandReach } from '../../../src/domain/character/HandReach.ts';

// Values from the gizzy measures: right shoulder (260, 318), upper 88, fore 84 + 10 (the palm centre).
const GIZZY = { shoulder: { x: 260, y: 318 }, upper: 88, fore: 94, turn: 1 } as const;

test('the hanging hand is below the shoulder, a little outward', () => {
  const hand = HandReach.of(ArmGeometry.for('neutral').right, GIZZY);
  assert.ok(Math.abs(hand.x - 272.25) < 0.5 && Math.abs(hand.y - 499.14) < 0.5, JSON.stringify(hand));
});

test('a pointing hand reaches out sideways at shoulder height', () => {
  const hand = HandReach.of(ArmGeometry.for('point').right, GIZZY);
  assert.ok(hand.x > 430 && Math.abs(hand.y - 318) < 25, JSON.stringify(hand));
});

test('the other turn mirrors the reach around the shoulder', () => {
  const hand = HandReach.of({ shoulder: 90, elbow: 0 }, { shoulder: { x: 0, y: 0 }, upper: 10, fore: 10, turn: -1 });
  assert.ok(Math.abs(hand.x + 20) < 1e-9 && Math.abs(hand.y) < 1e-9, JSON.stringify(hand));
});

test('foreshortening shortens only the upper arm', () => {
  const hand = HandReach.of({ shoulder: 0, elbow: 0, foreshortening: 0.5 }, { shoulder: { x: 0, y: 0 }, upper: 10, fore: 10, turn: 1 });
  assert.ok(Math.abs(hand.x) < 1e-9 && Math.abs(hand.y - 15) < 1e-9, JSON.stringify(hand));
});
