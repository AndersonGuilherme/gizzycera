import type { PlannedShot } from './ShotInput.ts';

/** A move of a stage element (a prop or an extra): who moves, from which frame, for how many. */
export type ElementMove = Readonly<{ who: string; start: number; frames: number }>;
/** A shot other than an insert is sampled on every frame that is a multiple of this (and on its first and last), so a walk between samples stays short and shots share samples. */
const SAMPLE_EVERY = 6;

/** A shot's span, `[from, to)`. */
export type SampleSpan = Readonly<{ from: number; to: number }>;

/** Where an insert looks: the end of the first move of its element that ends in the shot (at most its last frame), else its start. */
function momentOf(element: string | undefined, span: SampleSpan, moves: readonly ElementMove[]): number {
  const move = moves.find(({ who, start, frames }) => who === element && start < span.to && start + frames > span.from);
  return move === undefined ? span.from : Math.min(move.start + move.frames, span.to - 1);
}

/**
 * The frames a shot is framed on: an insert on one moment (its element where it lands; framed over the whole shot, a
 * prop that travels would make the region most of the stage), any other shot on every 6th timeline frame, its first and its last.
 */
export function samplesOf(shot: Pick<PlannedShot, 'type' | 'who'>, span: SampleSpan, moves: readonly ElementMove[]): number[] {
  if (shot.type === 'insert') return [momentOf(shot.who[0], span, moves)];
  const first = Math.floor(span.from / SAMPLE_EVERY) + 1;
  const count = Math.max(0, Math.ceil((span.to - 1) / SAMPLE_EVERY) - first);
  return [span.from, ...Array.from({ length: count }, (_unused, index) => (first + index) * SAMPLE_EVERY), span.to - 1];
}
