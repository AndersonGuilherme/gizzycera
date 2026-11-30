import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutPointsOf, isSafeCut } from '../../../src/domain/shot/CutPoints.ts';
import type { SegmentJson } from '../../../src/domain/timeline/VideoProps.ts';

const seg = (start: number, words: [number, number][]) => ({ start, lineDuration: 60, totalDuration: 75, words: words.map(([s, e]) => ({ text: 'w', start: s, end: e })) }) as SegmentJson;

test('line starts and word boundaries, never inside a word', () => {
  const points = cutPointsOf([seg(0, [[0, 10], [10, 20], [26, 40]]), seg(75, [[0, 30]])]);
  assert.deepEqual(points.map((p) => p.frame), [0, 10, 23, 75]);
  assert.equal(points.find((p) => p.frame === 23)!.gap, 6);
  assert.ok(points.every((p) => isSafeCut([seg(0, [[0, 10], [10, 20], [26, 40]]), seg(75, [[0, 30]])], p.frame)));
});
test('a frame inside a word is not safe', () => assert.equal(isSafeCut([seg(0, [[0, 30]])], 12), false));
test('a segment without words gives only its start', () => assert.deepEqual(cutPointsOf([seg(0, [])]).map((p) => p.frame), [0]));
test('a line start carries the previous line silence as its gap', () => {
  const points = cutPointsOf([seg(0, [[0, 40]]), seg(75, [[0, 30]])]);
  assert.deepEqual(points.map((p) => [p.frame, p.lineStart, p.gap]), [[0, true, 0], [75, true, 35]]);
});
test('overlapping words give no boundary, so no cut lands inside a word', () => {
  const segments = [seg(0, [[0, 12], [10, 20], [20, 30]])];
  const points = cutPointsOf(segments);
  assert.deepEqual(points.map((p) => p.frame), [0, 20]);
  assert.ok(points.every((p) => isSafeCut(segments, p.frame)));
});
test('a line start after a wordless segment carries the whole wordless span as its gap', () => {
  const points = cutPointsOf([seg(0, []), seg(75, [[0, 30]])]);
  assert.deepEqual(points.map((p) => [p.frame, p.lineStart, p.gap]), [[0, true, 0], [75, true, 75]]);
});
test('a boundary inside a longer word is not a cut point', () => {
  const segments = [seg(0, [[0, 40], [10, 20], [20, 30]])];
  assert.deepEqual(cutPointsOf(segments).map((p) => p.frame), [0]);
});
