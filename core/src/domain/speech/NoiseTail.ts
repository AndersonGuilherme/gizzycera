import { Audio } from './Audio.ts';

const FRAME = 0.01; // seconds per loudness frame
const QUIET = 0.02; // a frame under this share of the loudest frame is silence
const MIN_GAP = 0.08; // the silence before the burst lasts at least this long (seconds)
const MIN_BURST = 0.05;
const MAX_BURST = 0.3;
const KEEP = 0.04; // a little of the silence stays after the speech, so the cut is not abrupt
const AS_LOUD = 0.9; // the burst is as loud as the speech (a quieter ending is a real word)

type Run = readonly [start: number, end: number];

function rms(frame: Float32Array): number {
  return Math.sqrt(frame.reduce((sum, sample) => sum + sample * sample, 0) / frame.length);
}

function levelsOf(samples: Float32Array, window: number): number[] {
  const frames = Math.floor(samples.length / window);
  return Array.from({ length: frames }, (unused, index) => rms(samples.subarray(index * window, (index + 1) * window)));
}

// Closes the run that was open (if this frame is not quiet) and says where the run now open began.
function stepRuns(runs: Run[], open: number | undefined, [index, quiet]: readonly [number, boolean]): number | undefined {
  if (!quiet && open !== undefined) runs.push([open, index]);
  return quiet ? (open ?? index) : undefined;
}

function quietRuns(levels: readonly number[], limit: number): Run[] {
  const runs: Run[] = [];
  let open: number | undefined;
  for (let index = 0; index <= levels.length; index++) {
    open = stepRuns(runs, open, [index, (levels[index] ?? Infinity) < limit]);
  }
  return runs;
}

const loudest = (levels: readonly number[]): number => levels.reduce((max, level) => Math.max(max, level), 0);

function isTailGap([start, end]: Run, levels: readonly number[]): boolean {
  const burst = (levels.length - end) * FRAME;
  const long = (end - start) * FRAME >= MIN_GAP && burst >= MIN_BURST && burst <= MAX_BURST;
  return long && start > 0 && loudest(levels.slice(end)) >= AS_LOUD * loudest(levels.slice(0, start));
}

/**
 * Gemini speech ends with a ~0.16 s burst of noise after a short silence. Removes the burst with that silence
 * (keeping a sliver of it); speech without that ending is returned as it is.
 */
export function withoutNoiseTail(audio: Audio): Audio {
  const window = Math.round(audio.rate() * FRAME);
  const levels = levelsOf(audio.samples(), window);
  const gap = quietRuns(levels, loudest(levels) * QUIET).filter((run) => isTailGap(run, levels)).at(-1);
  if (!gap) return audio;
  const cut = Math.min(audio.samples().length, gap[0] * window + Math.round(KEEP * audio.rate()));
  return Audio.of(audio.samples().slice(0, cut), audio.rate());
}
