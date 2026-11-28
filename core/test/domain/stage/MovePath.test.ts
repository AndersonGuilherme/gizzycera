import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MovePath, type PathRequest } from '../../../src/domain/stage/MovePath.ts';
import type { PathKind } from '../../../src/domain/script/StageElements.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const WIDE = AspectRatio.of('16:9');
const path = (kind: PathKind, extra: Partial<PathRequest> = {}) => MovePath.of({ kind, from: { x: 960, y: 800 }, aspect: WIDE, ...extra });

test('an entrance comes from off screen to its place; an exit leaves the frame', () => {
  const entering = path('enter-left', { to: { x: 960, y: 800 } });
  assert.deepEqual(entering.start(), { x: -288, y: 800 });
  assert.deepEqual(entering.end(), { x: 960, y: 800 });
  const leaving = path('exit-right');
  assert.equal(leaving.end().x, 1.15 * 1920);
  assert.ok(Math.abs(leaving.length() - 0.65) < 1e-6);
  assert.equal(leaving.leavesFrame(), true);
  assert.equal(entering.leavesFrame(), false);
});

test('an arc rises above both ends; a fall lands on the ground; a bounce ends at its target', () => {
  const arc = path('arc', { to: { x: 1500, y: 300 } });
  const highest = Math.min(...Array.from({ length: 101 }, (_v, i) => arc.pointAt(i / 100).y));
  assert.ok(highest < 300 - 50, `peak at y ${highest}`);
  assert.equal(path('fall', { from: { x: 400, y: 200 } }).end().y, 820.8);
  assert.deepEqual(path('bounce', { to: { x: 1500, y: 800 } }).end(), { x: 1500, y: 800 });
});

test('fly-across goes away from the side the element is on', () => {
  assert.equal(path('fly-across', { from: { x: 300, y: 300 } }).end().x, 1.15 * 1920);
  assert.equal(path('fly-across', { from: { x: 1500, y: 300 } }).end().x, -0.15 * 1920);
  assert.equal(path('fly-across', { from: { x: 300, y: 300 } }).leavesFrame(), true);
});

test('a points path passes through every point', () => {
  const points = [{ x: 400, y: 400 }, { x: 900, y: 300 }, { x: 1400, y: 500 }];
  const through = path('points', { from: points[0]!, points });
  for (const point of points) {
    const nearest = Math.min(...Array.from({ length: 201 }, (_v, i) => Math.hypot(through.pointAt(i / 200).x - point.x, through.pointAt(i / 200).y - point.y)));
    assert.ok(nearest < 3, JSON.stringify(point));
  }
});

test('pointAt walks by arc length from start to end and clamps outside 0..1', () => {
  const line = path('exit-left');
  assert.deepEqual(line.pointAt(0), { x: 960, y: 800 });
  assert.ok(Math.abs(line.pointAt(0.5).x - (960 - 1248 / 2)) < 1e-6);
  assert.deepEqual(line.pointAt(2), line.end());
  assert.deepEqual(line.pointAt(-1), line.start());
});

test('an arc without a target is a readable refusal', () => assert.throws(() => path('arc'), /o trajeto "arc" precisa de "to"/));
test('a bounce without a target and a points path without points are refused', () => {
  assert.throws(() => path('bounce'), /o trajeto "bounce" precisa de "to"/);
  assert.throws(() => path('points'), /"points"/);
});
