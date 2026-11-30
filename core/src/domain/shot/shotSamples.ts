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

/**
 * The shot's geometry with the element `who` framed only where `moment` has it (an insert frames its element there),
 * every other box all along. An animal's face stays a face at every sample (W2), under its own id so it is no subject box.
 */
export function withElementAt(along: ShotGeometry, moment: ShotGeometry, who: string): ShotGeometry {
  const faces = along.elements.flatMap(({ id, head }) => (id === who && head ? [{ id: `${who} (rosto)`, box: head, head }] : []));
  const elements = [...along.elements.filter(({ id }) => id !== who), ...faces, ...moment.elements.filter(({ id }) => id === who)];
  return { figures: along.figures, elements };
}

/**
 * W5 in a shot: the fastest motion crosses at most this many screen px a frame. On Fofo's 29.5 px/frame walk, 2.24×
 * (66) passed the flash QA and 3.34× (98) did not; 55 keeps a margin under the one measured pass, as speeds are means
 * over up to 6 frames.
 */
export const MAX_SCREEN_SPEED = 55;

/** A stage point. */
type Spot = Readonly<{ x: number; y: number }>;

/** What moves in a shot, by id: each character by its feet, each prop or animal by its box centre. */
export function motionSpots(feet: ReadonlyMap<string, Spot>, elements: ShotGeometry['elements']): Map<string, Spot> {
  const centres = elements.map(({ id, box }): [string, Spot] => [id, { x: box.x + box.width / 2, y: box.y + box.height / 2 }]);
  return new Map([...feet, ...centres]);
}

/** The fastest anything moves between consecutive samples (`spotsAt`: by id, see `motionSpots`), in stage px per frame. */
export function fastestMotion(spotsAt: (frame: number) => ReadonlyMap<string, Spot>, samples: readonly number[]): number {
  const speeds = samples.slice(1).flatMap((frame, index) => {
    const [start, before, after] = [samples[index]!, spotsAt(samples[index]!), spotsAt(frame)];
    return [...after].map(([who, spot]) => {
      const from = before.get(who);
      return from ? Math.hypot(spot.x - from.x, spot.y - from.y) / (frame - start) : 0;
    });
  });
  return Math.max(0, ...speeds);
}

/** The closest zoom at which a motion of `speed` stage px a frame stays under `MAX_SCREEN_SPEED` on screen. */
export const motionCap = (speed: number): number => (speed > 0 ? MAX_SCREEN_SPEED / speed : Infinity);
