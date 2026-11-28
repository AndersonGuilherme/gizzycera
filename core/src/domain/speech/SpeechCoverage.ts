// Whether a voice take said the whole line: Whisper's words against the script. Catches the two known Qwen slips: the
// rest of the line swallowed after a one-word first sentence, and the last words (an address) dropped.
import { similarity } from './Similarity.ts';
import { comparableWords, wordErrors } from './WordErrorRate.ts';

/** `missing`: the script words not heard right (in script order). */
export type Coverage = Readonly<{ complete: boolean; missing: readonly string[] }>;

// Shorter lines (an interjection, a sneeze) are heard too loosely by Whisper to judge.
const SHORTEST_JUDGED = 3;
// More than this share of the words not heard right: a part of the line was swallowed or slurred.
const MOST_MISSING = 0.2;
// The last word counts as said when a heard word near the end is at least this close to it.
const CLOSE_ENOUGH = 0.6;

// The last script word against the last two heard words, alone and joined ("super poder" for "superpoder").
function endSaid(reference: readonly string[], heard: readonly string[]): boolean {
  const last = reference[reference.length - 1];
  const tail = heard.slice(-2);
  const candidates = [...tail, tail.join('')];
  return candidates.some((word) => similarity(word, last) >= CLOSE_ENOUGH);
}

// Whisper sometimes "hears" one letter or one word repeated for seconds ("Psssss…", "e e e e…"): a transcription to
// ignore, not a take to redo.
const HALLUCINATION = /(\p{L})\1{5,}|(?<!\p{L})(\p{L}+)(?:\s+\2){5,}/u;

// "ventooo" → "vento", "muuuito" → "muito": a stretched sound is written plainly by Whisper (rr and ss are kept).
const unstretched = (word: string) => word.replace(/(\p{L})\1{2,}/gu, '$1');

export function speechCoverage(script: string, heardText: string): Coverage {
  const reference = comparableWords(script).map(unstretched);
  if (reference.length < SHORTEST_JUDGED || HALLUCINATION.test(heardText)) return { complete: true, missing: [] };
  const heard = comparableWords(heardText).map(unstretched);
  const { missed } = wordErrors(reference, heard);
  const missing = [...missed].reverse();
  const complete = endSaid(reference, heard) && missed.length / reference.length <= MOST_MISSING;
  return { complete, missing };
}
