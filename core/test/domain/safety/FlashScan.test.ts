import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLASH_LIMITS, FlashScan } from '../../../src/domain/safety/FlashScan.ts';

const GRID = { columns: 12, rows: 6 } as const;
const CELLS = GRID.columns * GRID.rows;

const filled = (rgb: readonly [number, number, number], cells = CELLS): number[] =>
  Array.from({ length: CELLS }, (_empty, cell) => (cell < cells ? rgb : [20, 20, 20])).flat();
const BLACK = filled([0, 0, 0]);
const WHITE = filled([255, 255, 255]);

// `perSecond` full swings (dark → bright → dark) a second, for `seconds`.
function strobe(perSecond: number, seconds: number, [bright, dark] = [WHITE, BLACK]): number[][] {
  const half = 30 / (2 * perSecond);
  return Array.from({ length: 30 * seconds }, (_empty, frame) => (Math.floor(frame / half) % 2 === 0 ? dark : bright));
}

test('the limits are WCAG 2.3.1: 3 flashes a second, a 10% luminance change, the darker state below 0.8', () => {
  assert.equal(FLASH_LIMITS.flashesPerSecond, 3);
  assert.equal(FLASH_LIMITS.luminanceChange, 0.1);
  assert.equal(FLASH_LIMITS.darkerBelow, 0.8);
  assert.equal(FLASH_LIMITS.redFlashesPerSecond, 0);
});

test('a still video and 3 flashes a second pass; 5 flashes a second over the whole frame is a problem', () => {
  assert.deepEqual(FlashScan.of(Array.from({ length: 90 }, () => BLACK), GRID, 30).problems(), []);
  assert.deepEqual(FlashScan.of(strobe(3, 3), GRID, 30).problems(), []);
  const problems = FlashScan.of(strobe(5, 3), GRID, 30).problems();
  assert.ok(problems.length > 0);
  assert.ok(problems.every((problem) => problem.flashes > 3 && problem.kind === 'general'));
  assert.deepEqual(problems.map((problem) => problem.second), [0, 1, 2]);
});

test('a small flashing spot (under a quarter of any third-by-third window) is not a general flash', () => {
  const spot = filled([255, 255, 255], 1);
  const frames = strobe(6, 2, [spot, filled([0, 0, 0], 1)]);
  assert.deepEqual(FlashScan.of(frames, GRID, 30).problems(), []);
});

test('changes under 10% of luminance, or between two bright states (both above 0.8), are not flashes', () => {
  const dim = filled([40, 40, 40]);
  const dimmer = filled([30, 30, 30]);
  assert.deepEqual(FlashScan.of(strobe(8, 2, [dim, dimmer]), GRID, 30).problems(), []);
  const bright = filled([255, 255, 255]);
  const lessBright = filled([240, 240, 240]);
  assert.deepEqual(FlashScan.of(strobe(8, 2, [bright, lessBright]), GRID, 30).problems(), []);
});

test('a saturated red flash is a problem even once a second (red flashes are not allowed)', () => {
  const red = filled([220, 0, 0]);
  const problems = FlashScan.of(strobe(1, 2, [red, filled([60, 60, 60])]), GRID, 30).problems();
  assert.ok(problems.some((problem) => problem.kind === 'red'));
});

test('a slow fade is one change, not a flash', () => {
  const frames = Array.from({ length: 90 }, (_empty, frame) => filled([Math.round((255 * frame) / 89), Math.round((255 * frame) / 89), Math.round((255 * frame) / 89)]));
  assert.deepEqual(FlashScan.of(frames, GRID, 30).problems(), []);
});
