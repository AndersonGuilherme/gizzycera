// Filters and helpers for the sounds made of noise and clicks (the bells, the foley): a seeded noise source, a
// band-pass whose centre may glide, a one-pole low-pass, mixing at an offset. All deterministic.
import { SOUND_RATE } from './soundSynthesis.ts';
import type { Curve } from './soundVoices.ts';

const NOISE_MODULUS = 2147483647;
const NOISE_MULTIPLIER = 16807;

/** A source of white noise between −1 and 1 from a fixed seed. */
export function noiseSource(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * NOISE_MULTIPLIER) % NOISE_MODULUS;
    return (state / NOISE_MODULUS) * 2 - 1;
  };
}

export const steady = (value: number): Curve => () => value;

/** Smooth rise from `start` to 1 at `peak`, then smooth fall to 0 at `end` (seconds). */
export const bump = (start: number, peak: number, end: number): Curve => (time) => {
  const smooth = (ratio: number) => { const clamped = Math.max(0, Math.min(1, ratio)); return clamped * clamped * (3 - 2 * clamped); };
  return time < peak ? smooth((time - start) / (peak - start)) : smooth((end - time) / (end - peak));
};

/** A resonant band-pass (unity gain at its centre, in Hz; `quality` = centre / bandwidth); the centre may follow a curve. */
export function bandpass(samples: Float32Array, centre: Curve | number, quality: number): Float32Array {
  const frequency = typeof centre === 'number' ? steady(centre) : centre;
  const out = new Float32Array(samples.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  samples.forEach((x, index) => {
    const angle = (2 * Math.PI * frequency(index / SOUND_RATE)) / SOUND_RATE;
    const alpha = Math.sin(angle) / (2 * quality);
    const y = (alpha * (x - x2) + 2 * Math.cos(angle) * y1 - (1 - alpha) * y2) / (1 + alpha);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    out[index] = y;
  });
  return out;
}

/** A one-pole low-pass at `cutoff` Hz. */
export function lowpass(samples: Float32Array, cutoff: number): Float32Array {
  const coefficient = 1 - Math.exp((-2 * Math.PI * cutoff) / SOUND_RATE);
  let state = 0;
  return samples.map((sample) => (state += coefficient * (sample - state)));
}

/** Adds `source` (times `gain`, default 1) to `target` from second `at` (default 0). */
export function mixInto(target: Float32Array, source: Float32Array, { at = 0, gain = 1 }: Readonly<{ at?: number; gain?: number }> = {}): void {
  const start = Math.round(at * SOUND_RATE);
  for (let index = 0; index < source.length && start + index < target.length; index++) target[start + index]! += source[index]! * gain;
}

/** The samples scaled so the loudest is 1 (the parts of a sound are balanced against each other from there). */
export function normalised(samples: Float32Array): Float32Array {
  const loudest = samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
  return samples.map((sample) => sample / loudest);
}

/** The samples times a curve of the time. */
export const enveloped = (samples: Float32Array, curve: Curve): Float32Array => samples.map((sample, index) => sample * curve(index / SOUND_RATE));
