import type { PairJson, StageChanges } from '../script/StageElements.ts';

/** The pair unless one of it is in `taken`. */
const freeOf = (pair: PairJson | undefined, taken: readonly string[]): PairJson | undefined =>
  (pair?.between.some((id) => taken.includes(id)) ? undefined : pair);

const touching = (changes: StageChanges): string[] => (changes.touch === undefined ? [] : [changes.touch.by, changes.touch.target]);

/**
 * The line's high-five, unless one of the pair is busy in the line's touch (its toucher or the one touched): a character
 * does one contact in a line, so the touch keeps it and the high-five is skipped (the check reports it).
 */
export const freeHighFive = (changes: StageChanges): PairJson | undefined => freeOf(changes.highFive, touching(changes));

/** The line's holding hands, unless one of the pair is busy in the line's touch or (kept) high-five: then it is skipped. */
export const freeHoldHands = (changes: StageChanges): PairJson | undefined =>
  freeOf(changes.holdHands, [...touching(changes), ...(freeHighFive(changes)?.between ?? [])]);

/** The line's hug, unless one of the pair is busy in the line's touch, (kept) high-five or (kept) holding hands: then it is skipped. */
export const freeHug = (changes: StageChanges): PairJson | undefined =>
  freeOf(changes.hug, [...touching(changes), ...(freeHighFive(changes)?.between ?? []), ...(freeHoldHands(changes)?.between ?? [])]);
