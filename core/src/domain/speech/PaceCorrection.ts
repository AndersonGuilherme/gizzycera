// The pace correction of a voice line: its long silences are capped, and a voice slower than the target is sped up
// (never beyond MAX_SPEEDUP, so it does not sound rushed).
import { Audio } from './Audio.ts';
import { cappedSilences, SILENCE_CAP, wordsPerSpokenSecond } from './SpeechRate.ts';
import { stretched } from './TimeStretch.ts';

/** The fastest a line is sped up. */
export const MAX_SPEEDUP = 1.25;
const STILL_SLOW = 0.85;

/** A corrected voice line: the audio, the speed-up applied and the words per spoken second now (if measurable). */
export type Paced = Readonly<{ audio: Audio; factor: number; wordsPerSecond?: number }>;

// How much faster to play a line spoken at `rate` words per second to reach `target`: never slower, never above the limit.
function speedUp(rate: number | undefined, target: number): number {
  if (rate === undefined) return 1;
  return Math.round(Math.min(Math.max(target / rate, 1), MAX_SPEEDUP) * 100) / 100;
}

/** The line with its silences capped and, when it is slower than `target` words per second, sped up. */
export function paced(audio: Audio, text: string, target: number): Paced {
  const capped = cappedSilences(audio, SILENCE_CAP);
  const factor = speedUp(wordsPerSpokenSecond(text, capped), target);
  const result = stretched(capped, factor);
  return { audio: result, factor, wordsPerSecond: wordsPerSpokenSecond(text, result) };
}

/** True when the corrected line is still clearly slower than `target`. */
export function isStillSlow(line: Paced, target: number): boolean {
  return line.wordsPerSecond !== undefined && line.wordsPerSecond < STILL_SLOW * target;
}
