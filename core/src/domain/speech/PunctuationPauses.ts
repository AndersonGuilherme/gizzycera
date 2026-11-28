// The pauses inside a line: the voice's own silences at the punctuation, made at least as long as a person would
// breathe. The local voices rush them (measured: Kokoro 0.2 s, Qwen 0.3 s, sometimes none). Only silences the voice
// already made are stretched: the longest ones are taken as the sentence ends, the next ones as the commas.
import { Audio } from './Audio.ts';

/** Seconds of silence, at least, after a sentence end (. ! ? … : ;) and after a comma inside the line. */
export type InnerPauses = Readonly<{ sentence: number; comma: number }>;
type Gap = Readonly<{ start: number; length: number }>;

const SENTENCE_SHARE = 0.8;
const COMMA_SHARE = 0.4;
const FRAME_SECONDS = 0.01;
// Shorter silences are the closure of a consonant, not a pause.
const SHORTEST_GAP_FRAMES = 8;
const QUIET_SHARE = 0.03;

/** The inner pauses that go with a line pause (voice.linePause). */
export const innerPauses = (linePause: number): InnerPauses => ({ sentence: linePause * SENTENCE_SHARE, comma: linePause * COMMA_SHARE });

// Punctuation followed by more words: the marks inside the line, not the one that ends it.
const countInside = (text: string, mark: RegExp) => [...text.matchAll(mark)].length;
const SENTENCE_INSIDE = /[.!?…:;]+["'”»)]*\s+(?=\S)/gu;
const COMMA_INSIDE = /,\s+(?=\S)/gu;

function loudness(samples: Float32Array, frame: number): number[] {
  const count = Math.floor(samples.length / frame);
  return Array.from({ length: count }, (_value, index) => {
    const part = samples.subarray(index * frame, (index + 1) * frame);
    return Math.sqrt(part.reduce((sum, sample) => sum + sample * sample, 0) / frame);
  });
}

// The silent runs between the first and the last voiced frame, in samples.
function gapsOf(samples: Float32Array, frame: number): Gap[] {
  const levels = loudness(samples, frame);
  const quiet = Math.max(...levels) * QUIET_SHARE;
  const voiced = levels.map((level) => level > quiet);
  const runs: Gap[] = [];
  let start = -1;
  voiced.forEach((isVoiced, index) => {
    if (!isVoiced && start < 0) start = index;
    if (!isVoiced) return;
    if (start > 0 && index - start >= SHORTEST_GAP_FRAMES) runs.push({ start: start * frame, length: (index - start) * frame });
    start = -1;
  });
  return runs;
}

type Stretch = Readonly<{ at: number; extra: number }>;

function stretchesOf(gaps: readonly Gap[], targets: readonly number[]): Stretch[] {
  const longest = [...gaps].sort((one, other) => other.length - one.length).slice(0, targets.length);
  const stretches = longest.map((gap, index) => ({ at: gap.start + Math.floor(gap.length / 2), extra: targets[index] - gap.length }));
  return stretches.filter(({ extra }) => extra > 0).sort((one, other) => one.at - other.at);
}

function withSilences(samples: Float32Array, stretches: readonly Stretch[]): Float32Array {
  const output = new Float32Array(samples.length + stretches.reduce((sum, { extra }) => sum + extra, 0));
  let read = 0;
  let write = 0;
  for (const { at, extra } of stretches) {
    output.set(samples.subarray(read, at), write);
    write += at - read + extra;
    read = at;
  }
  output.set(samples.subarray(read), write);
  return output;
}

/** The line audio with its punctuation pauses stretched to at least `pauses`; the same audio when nothing changes. */
export function withPunctuationPauses(audio: Audio, text: string, pauses: InnerPauses): Audio {
  const rate = audio.rate();
  const toSamples = (seconds: number) => Math.round(seconds * rate);
  const targets = [
    ...Array<number>(countInside(text, SENTENCE_INSIDE)).fill(toSamples(pauses.sentence)),
    ...Array<number>(countInside(text, COMMA_INSIDE)).fill(toSamples(pauses.comma)),
  ];
  const stretches = stretchesOf(gapsOf(audio.samples(), toSamples(FRAME_SECONDS)), targets);
  return stretches.length ? Audio.of(withSilences(audio.samples(), stretches), rate) : audio;
}
