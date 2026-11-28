// Raises or lowers the pitch of a voice keeping its timbre and its duration (TD-PSOLA, as the motor's question rise):
// each voice cycle is cut with a window around its peak and laid again closer together (higher) or farther apart.
import { Audio } from './Audio.ts';

type Mark = Readonly<{ at: number; period: number; voiced: boolean }>;
type Signal = Readonly<{ samples: Float32Array; rate: number }>;

const WINDOW_SECONDS = 0.03;
const HIGHEST_PITCH = 400;
const LOWEST_PITCH = 70;
const SILENCE_ENERGY = 2e-5;
const MINIMUM_CORRELATION = 0.5;
const UNVOICED_STEP_SECONDS = 0.005;
const SHORTEST_STEP = 20;
const COVERED = 0.15;
const OCTAVE_TOLERANCE = 0.95;

function correlation({ samples, rate }: Signal, start: number, lag: number): number {
  const length = Math.round(WINDOW_SECONDS * rate);
  let [product, first, second] = [0, 0, 0];
  for (let index = start; index < start + length; index++) {
    product += samples[index] * samples[index + lag];
    first += samples[index] ** 2;
    second += samples[index + lag] ** 2;
  }
  return product / Math.sqrt(first * second + 1e-12);
}

function energyAt({ samples }: Signal, start: number, length: number): number {
  return samples.subarray(start, start + length).reduce((sum, sample) => sum + sample * sample, 0) / length;
}

// The voice period (samples) around `center`, or null where there is no voice.
function periodAt(signal: Signal, center: number): number | null {
  const length = Math.round(WINDOW_SECONDS * signal.rate);
  const [shortest, longest] = [Math.floor(signal.rate / HIGHEST_PITCH), Math.floor(signal.rate / LOWEST_PITCH)];
  const start = Math.max(0, center - length);
  if (start + length + longest >= signal.samples.length || energyAt(signal, start, length) < SILENCE_ENERGY) return null;
  const scores = Array.from({ length: longest - shortest + 1 }, (_value, offset) => correlation(signal, start, shortest + offset));
  const best = Math.max(...scores);
  // The first lag almost as good as the best: a lag of two periods scores as high on a steady voice (octave error).
  const first = scores.findIndex((score) => score >= best * OCTAVE_TOLERANCE);
  return best > MINIMUM_CORRELATION ? shortest + first : null;
}

function peakNear({ samples }: Signal, position: number, period: number): number {
  const from = Math.max(0, position - (period >> 2));
  const to = Math.min(samples.length, position + (period >> 2));
  let peak = position;
  for (let index = from; index < to; index++) peak = Math.abs(samples[index]) > Math.abs(samples[peak]) ? index : peak;
  return peak;
}

function marksOf(signal: Signal): Mark[] {
  const marks: Mark[] = [];
  const step = Math.round(UNVOICED_STEP_SECONDS * signal.rate);
  for (let position = 0; position < signal.samples.length;) {
    const period = periodAt(signal, position);
    const mark = period ? { at: peakNear(signal, position, period), period, voiced: true } : { at: position, period: step, voiced: false };
    marks.push(mark);
    position = mark.at + mark.period;
  }
  return marks;
}

function addWindow(output: Readonly<{ sum: Float32Array; weight: Float32Array }>, signal: Signal, place: Readonly<{ mark: Mark; to: number }>): void {
  const { mark, to } = place;
  const from = Math.max(-mark.period, -mark.at, -to);
  const until = Math.min(mark.period, signal.samples.length - mark.at, output.sum.length - to);
  for (let offset = from; offset < until; offset++) {
    const weight = 0.5 - 0.5 * Math.cos((Math.PI * (offset + mark.period)) / mark.period);
    output.sum[to + offset] += signal.samples[mark.at + offset] * weight;
    output.weight[to + offset] += weight;
  }
}

// The analysis mark nearest to an output position, searching on from the last one used.
function nearestMark(marks: readonly Mark[], { from, to }: Readonly<{ from: number; to: number }>): number {
  let index = from;
  while (index + 1 < marks.length && Math.abs(marks[index + 1].at - to) <= Math.abs(marks[index].at - to)) index++;
  return index;
}

/** The audio `semitones` higher (or lower, when negative); 0 gives the same audio. */
export function shiftedPitch(audio: Audio, semitones: number): Audio {
  if (semitones === 0) return audio;
  const signal = { samples: audio.samples(), rate: audio.rate() };
  const marks = marksOf(signal);
  const ratio = 2 ** (semitones / 12);
  const output = { sum: new Float32Array(signal.samples.length), weight: new Float32Array(signal.samples.length) };
  let index = 0;
  for (let to = 0; to < output.sum.length;) {
    index = nearestMark(marks, { from: index, to });
    const mark = marks[index];
    addWindow(output, signal, { mark, to });
    to += Math.max(SHORTEST_STEP, Math.round(mark.voiced ? mark.period / ratio : mark.period));
  }
  return Audio.of(output.sum.map((sum, at) => (output.weight[at] > COVERED ? sum / output.weight[at] : 0)), signal.rate);
}
