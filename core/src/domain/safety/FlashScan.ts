import { Light } from './Light.ts';

/**
 * WCAG 2.3.1 (and the Harding / ITU-R BT.1702 guidance): no more than 3 general flashes in any second; a flash is a pair
 * of opposing changes of 10% of relative luminance with the darker state below 0.8, over at least a quarter of a
 * 10° field (a third of the frame by a third, at the usual distance). Saturated red flashes are not allowed at all.
 */
export const FLASH_LIMITS = {
  flashesPerSecond: 3, luminanceChange: 0.1, darkerBelow: 0.8, redChroma: 0.2, redFlashesPerSecond: 0, windowShare: 1 / 3, areaShare: 0.25,
} as const;

/** The cells of a frame, sampled small (each cell is the average colour of its part of the frame). */
export type Grid = Readonly<{ columns: number; rows: number }>;
export type FlashKind = 'general' | 'red';
/** A second (counted from 0) whose flashes go past the limit. */
export type FlashProblem = Readonly<{ second: number; kind: FlashKind; flashes: number }>;

type Track = { extreme: number; direction: number; reference: Light };
type Change = Readonly<{ general: number; red: boolean }>;

function lightsOf(frame: ArrayLike<number>, cells: number): Light[] {
  return Array.from({ length: cells }, (_empty, cell) => Light.of([frame[cell * 3]!, frame[cell * 3 + 1]!, frame[cell * 3 + 2]!]));
}

// +1 or -1 when the luminance moved 10% from its last extreme the other way (the darker state below 0.8), else 0.
function luminanceChange(track: Track, luminance: number): number {
  const step = luminance - track.extreme;
  const opposite = Math.sign(step) !== track.direction;
  const flashing = Math.abs(step) >= FLASH_LIMITS.luminanceChange && Math.min(luminance, track.extreme) < FLASH_LIMITS.darkerBelow;
  if (!opposite) track.extreme = luminance;
  if (!opposite || !flashing) return 0;
  track.extreme = luminance;
  track.direction = Math.sign(step);
  return track.direction;
}

// A change to or from a saturated red whose chromaticity moved more than 0.2.
function redChange(track: Track, light: Light): boolean {
  const red = light.isSaturatedRed() || track.reference.isSaturatedRed();
  const changed = red && light.chromaDistance(track.reference) > FLASH_LIMITS.redChroma;
  if (changed || !red) track.reference = light;
  return changed;
}

function changesOf(tracks: Track[], lights: readonly Light[]): Change[] {
  return lights.map((light, cell) => ({ general: luminanceChange(tracks[cell]!, light.luminance()), red: redChange(tracks[cell]!, light) }));
}

type Size = Readonly<{ columns: number; rows: number }>;

// The summed-area table of the mask: `table[row][column]` counts the marked cells above and to the left.
function summedArea(mask: readonly boolean[], grid: Grid): number[][] {
  const table = Array.from({ length: grid.rows + 1 }, () => new Array<number>(grid.columns + 1).fill(0));
  const cells = Array.from({ length: grid.rows * grid.columns }, (_empty, cell) => cell);
  cells.forEach((cell) => {
    const row = Math.floor(cell / grid.columns) + 1;
    const column = (cell % grid.columns) + 1;
    table[row]![column] = (mask[cell] ? 1 : 0) + table[row - 1]![column]! + table[row]![column - 1]! - table[row - 1]![column - 1]!;
  });
  return table;
}

// The marked cells of every window of `size` in the grid.
function windowCounts(mask: readonly boolean[], grid: Grid, size: Size): number[] {
  const table = summedArea(mask, grid);
  const across = grid.columns - size.columns + 1;
  const starts = Array.from({ length: (grid.rows - size.rows + 1) * across }, (_empty, index) => [Math.floor(index / across), index % across] as const);
  const sum = (row: number, column: number) => table[row]![column]!;
  return starts.map(([row, column]) => sum(row + size.rows, column + size.columns) - sum(row, column + size.columns) - sum(row + size.rows, column) + sum(row, column));
}

// Whether the cells that changed fill a quarter of some window of a third by a third of the frame.
function coversWindow(mask: readonly boolean[], grid: Grid): boolean {
  const size: Size = { columns: Math.max(1, Math.round(grid.columns * FLASH_LIMITS.windowShare)), rows: Math.max(1, Math.round(grid.rows * FLASH_LIMITS.windowShare)) };
  const needed = Math.max(1, Math.ceil(size.columns * size.rows * FLASH_LIMITS.areaShare));
  return windowCounts(mask, grid, size).some((count) => count >= needed);
}

type Marks = Readonly<Record<FlashKind, boolean[]>>;

function marksOf(frames: readonly ArrayLike<number>[], grid: Grid): Marks {
  const cells = grid.columns * grid.rows;
  const first = lightsOf(frames[0] ?? [], cells);
  const tracks: Track[] = first.map((light) => ({ extreme: light.luminance(), direction: 0, reference: light }));
  const changes = frames.map((frame) => changesOf(tracks, lightsOf(frame, cells)));
  const general = changes.map((frame) => coversWindow(frame.map(({ general: change }) => change > 0), grid) || coversWindow(frame.map(({ general: change }) => change < 0), grid));
  return { general, red: changes.map((frame) => coversWindow(frame.map(({ red }) => red), grid)) };
}

function problemsOf(marks: readonly boolean[], fps: number, kind: FlashKind): FlashProblem[] {
  const limit = kind === 'general' ? FLASH_LIMITS.flashesPerSecond : FLASH_LIMITS.redFlashesPerSecond;
  const windows = marks.map((_mark, start) => ({ second: Math.floor(start / fps), flashes: Math.floor(marks.slice(start, start + fps).filter(Boolean).length / 2) }));
  const over = windows.filter(({ flashes }) => flashes > limit);
  const seconds = [...new Set(over.map(({ second }) => second))];
  return seconds.map((second) => ({ second, kind, flashes: Math.max(...over.filter((each) => each.second === second).map(({ flashes }) => flashes)) }));
}

/** Scans the frames of a video (each an RGB grid, 0–255, row by row) for the seconds that flash past the limits. */
export class FlashScan {
  readonly #problems: readonly FlashProblem[];

  private constructor(problems: readonly FlashProblem[]) {
    this.#problems = problems;
  }

  static of(frames: readonly ArrayLike<number>[], grid: Grid, fps: number): FlashScan {
    const marks = marksOf(frames, grid);
    return new FlashScan([...problemsOf(marks.general, fps, 'general'), ...problemsOf(marks.red, fps, 'red')]);
  }

  problems(): readonly FlashProblem[] {
    return this.#problems;
  }
}
