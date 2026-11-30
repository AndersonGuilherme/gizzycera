import type { ShotGeometry } from './shotRegions.ts';

/** A move of a stage element (a prop or an extra): who moves, from which frame, for how many. */
export type ElementMove = Readonly<{ who: string; start: number; frames: number }>;
/** A shot other than an insert is sampled on every frame that is a multiple of this (and on its first and last), so a walk between samples stays short and shots share samples. */
const SAMPLE_EVERY = 6;

/** A shot's span, `[from, to)`. */
export type SampleSpan = Readonly<{ from: number; to: number }>;

/** Where an insert looks: the end of the first move of its element that ends in the shot (at most its last frame), else its start. */
export function insertMoment(element: string | undefined, span: SampleSpan, moves: readonly ElementMove[]): number {
  const move = moves.find(({ who, start, frames }) => who === element && start < span.to && start + frames > span.from);
  return move === undefined ? span.from : Math.min(move.start + move.frames, span.to - 1);
}

/**
 * The frames a shot is framed on: every 6th timeline frame, its first and its last (W2 holds over the whole shot). An
 * insert frames its element at one moment instead (`insertMoment`, `withElementAt`): over the whole shot, a prop that
 * travels would make the region most of the stage.
 */
export function samplesOf(span: SampleSpan): number[] {
  const first = Math.floor(span.from / SAMPLE_EVERY) + 1;
  const count = Math.max(0, Math.ceil((span.to - 1) / SAMPLE_EVERY) - first);
  return [span.from, ...Array.from({ length: count }, (_unused, index) => (first + index) * SAMPLE_EVERY), span.to - 1];
}

/** The shot's geometry with the element `who` only where `moment` has it: an insert frames its element there, every other box all along. */
export function withElementAt(along: ShotGeometry, moment: ShotGeometry, who: string): ShotGeometry {
  const elements = [...along.elements.filter(({ id }) => id !== who), ...moment.elements.filter(({ id }) => id === who)];
  return { figures: along.figures, elements };
}

/** W5 in a shot: the fastest walk crosses at most this many screen px a frame (on Fofo's 29.5 px/frame walk, 2.24× (66) passes the flash QA, 3.34× (98) does not). */
export const MAX_SCREEN_SPEED = 65;

/** A stage point. */
type Spot = Readonly<{ x: number; y: number }>;

/** The fastest any character walks between consecutive samples, in stage px per frame. */
export function fastestWalk(feetAt: (frame: number) => ReadonlyMap<string, Spot>, samples: readonly number[]): number {
  const speeds = samples.slice(1).flatMap((frame, index) => {
    const [start, before, after] = [samples[index]!, feetAt(samples[index]!), feetAt(frame)];
    return [...after].map(([who, spot]) => {
      const from = before.get(who);
      return from ? Math.hypot(spot.x - from.x, spot.y - from.y) / (frame - start) : 0;
    });
  });
  return Math.max(0, ...speeds);
}

/** The closest zoom at which a walk of `speed` stage px a frame stays under `MAX_SCREEN_SPEED` on screen. */
export const motionCap = (speed: number): number => (speed > 0 ? MAX_SCREEN_SPEED / speed : Infinity);
