import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awningOutline } from '../../../src/presentation/scenes/scenario/backgrounds/awningOutline.ts';

// The end points of each segment of a path made of M, L and Q commands, in order.
function endPoints(path: string): { x: number; y: number }[] {
  const commands = [...path.matchAll(/([MLQ])([^MLQZ]*)/g)];
  return commands.map(([, , args]) => {
    const numbers = args!.trim().split(/[\s,]+/).map(Number);
    return { x: numbers[numbers.length - 2]!, y: numbers[numbers.length - 1]! };
  });
}

const AWNING = { half: 300, top: -600, edge: -505, stripes: 8, droop: 46 } as const;

test('the awning outline runs around its edge: no line cuts across the stripes', () => {
  const points = endPoints(awningOutline(AWNING));
  const width = (2 * AWNING.half) / AWNING.stripes;
  points.slice(1).forEach((point, index) => {
    const from = points[index]!;
    const across = Math.abs(point.x - from.x) > width + 1 && Math.abs(point.y - from.y) > 1;
    assert.equal(across, false, `segment ${index} goes from (${from.x}, ${from.y}) to (${point.x}, ${point.y})`);
  });
});

test('the awning outline closes on its left side, back up to where it started', () => {
  const path = awningOutline(AWNING);
  const points = endPoints(path);
  assert.match(path, /Z$/);
  assert.equal(points.at(-1)!.x, -AWNING.half);
  assert.equal(points.at(-1)!.y, AWNING.edge);
  assert.deepEqual(points[0], { x: -AWNING.half - 10, y: AWNING.top });
});

test('the awning outline has one scallop per stripe along the bottom', () => {
  assert.equal((awningOutline(AWNING).match(/Q/g) ?? []).length, AWNING.stripes);
});
