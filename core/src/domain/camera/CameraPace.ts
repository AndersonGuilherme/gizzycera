import { Frame } from '../values/Time.ts';
import type { CameraMove } from './CameraMove.ts';
import type { Framing } from './Framing.ts';
import type { MotionLimits } from './MotionMode.ts';

/** The frame since the camera was set (the scene start or the beat that changed it) and how many frames it has on screen. */
export type CameraClock = Readonly<{ frame: number; frames: number }>;

const FPS = 30;
const SAMPLES = 120;
const START = Frame.of(0);

type Peaks = Readonly<{ zoom: number; pan: number }>;

const zoomStep = (from: Framing, to: Framing): number => Math.abs(to.zoom - from.zoom);
const panStep = (from: Framing, to: Framing): number => Math.hypot(to.x - from.x, to.y - from.y);

// The fastest change along the move, per unit of progress (the easing makes the middle faster than the average).
function peaksOf(move: CameraMove): Peaks {
  const framings = Array.from({ length: SAMPLES + 1 }, (_empty, step) => move.framingAt(step / SAMPLES, START));
  const pairs = framings.slice(1).map((framing, index) => [framings[index]!, framing] as const);
  const peak = (step: (from: Framing, to: Framing) => number) => Math.max(0, ...pairs.map(([from, to]) => step(from, to) * SAMPLES));
  return { zoom: peak(zoomStep), pan: peak(panStep) };
}

/**
 * The pace of a camera move under the speed limits: a move asked in too short a time goes at the cap instead (and may
 * not reach its end before the scene changes), so no zoom or pan rushes.
 */
export class CameraPace {
  readonly #minimumFrames: number;

  private constructor(minimumFrames: number) {
    this.#minimumFrames = minimumFrames;
  }

  static of(move: CameraMove, limits: MotionLimits): CameraPace {
    const peaks = peaksOf(move);
    const seconds = Math.max(peaks.zoom / limits.zoomPerSecond, peaks.pan / limits.panPerSecond);
    return new CameraPace(Math.ceil(seconds * FPS));
  }

  /** The shortest time the move may take under the limits. */
  minimumSeconds(): number {
    return this.#minimumFrames / FPS;
  }

  /** From 0 (the camera was just set) to 1 (the end of the move). */
  progress(clock: CameraClock): number {
    const span = Math.max(clock.frames - 1, this.#minimumFrames, 1);
    return Math.min(1, clock.frame / span);
  }
}
