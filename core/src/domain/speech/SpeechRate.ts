// How fast a voice really speaks: the words per second of speech, leaving out the ends and the long pauses, and a cap
// for the silences so a sped-up voice does not keep its slow voice's pauses.
import { Audio } from './Audio.ts';
import { frameLength, quietFrames } from './Quiet.ts';

/** Silences up to this long (seconds) are part of the speech; longer ones are not counted as spoken time. */
export const MEASURED_GAP = 0.25;
/** The longest silence (seconds) to keep after the voice is sped up. */
export const SILENCE_CAP = 0.4;
const MIN_WORDS = 3;
const MIN_SPOKEN = 0.6;

type Run = Readonly<{ start: number; end: number }>; // frames, end excluded

// The runs of quiet frames.
function quietRuns(quiet: readonly boolean[]): Run[] {
  const runs: Run[] = [];
  let start = -1;
  [...quiet, false].forEach((isQuiet, index) => {
    if (isQuiet && start < 0) start = index;
    if (isQuiet || start < 0) return;
    runs.push({ start, end: index });
    start = -1;
  });
  return runs;
}

const frameSeconds = (audio: Audio): number => frameLength(audio) / audio.rate();

// The silences with voice on both sides: the ends of the audio are not between words.
const internalRuns = (quiet: readonly boolean[]): Run[] => quietRuns(quiet).filter((run) => run.start > 0 && run.end < quiet.length);

/** Seconds of speech: the voiced time plus the silences between words, without those longer than MEASURED_GAP. */
export function spokenSeconds(audio: Audio): number {
  const quiet = quietFrames(audio);
  const longGap = Math.round(MEASURED_GAP / frameSeconds(audio));
  const kept = internalRuns(quiet).filter((run) => run.end - run.start <= longGap);
  const frames = quiet.filter((isQuiet) => !isQuiet).length + kept.reduce((sum, run) => sum + run.end - run.start, 0);
  return frames * frameSeconds(audio);
}

/** Words per spoken second; undefined when the text or the speech is too short to trust the measure. */
export function wordsPerSpokenSecond(text: string, audio: Audio): number | undefined {
  const words = text.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  const spoken = spokenSeconds(audio);
  return words < MIN_WORDS || spoken < MIN_SPOKEN ? undefined : words / spoken;
}

// The sample ranges to keep: the whole audio but the middle of each internal silence longer than `keep` samples.
function keptRanges(quiet: readonly boolean[], audio: Audio, keep: number): Run[] {
  const frame = frameLength(audio);
  const span = (run: Run): Run => ({ start: run.start * frame, end: run.end * frame });
  const longs = internalRuns(quiet).map(span).filter((run) => run.end - run.start > keep);
  const total = audio.samples().length;
  const starts = [0, ...longs.map((run) => run.end - Math.ceil(keep / 2))];
  const ends = [...longs.map((run) => run.start + Math.floor(keep / 2)), total];
  return starts.map((start, index) => ({ start, end: ends[index] }));
}

/** The audio with every internal silence longer than `longest` seconds cut to it (its first and last halves are kept). */
export function cappedSilences(audio: Audio, longest: number): Audio {
  const quiet = quietFrames(audio);
  if (quiet.every(Boolean)) return audio;
  const samples = audio.samples();
  const keep = Math.round(longest * audio.rate());
  const ranges = keptRanges(quiet, audio, keep);
  const output = new Float32Array(ranges.reduce((sum, range) => sum + range.end - range.start, 0));
  let write = 0;
  for (const range of ranges) {
    output.set(samples.subarray(range.start, range.end), write);
    write += range.end - range.start;
  }
  return Audio.of(output, audio.rate());
}
