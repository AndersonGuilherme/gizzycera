// What the comedy sounds are made of: a voice whose pitch and loudness follow the time, a burst of filtered noise, and
// the finishing (a short fade at the end, the peak at −3 dBFS). All deterministic: the noise has a fixed seed.
import { oscillator, SOUND_RATE, type Shape } from './soundSynthesis.ts';

/** Loudness or pitch as a function of the seconds since the voice or the burst started. */
export type Curve = (time: number) => number;

/** A tone whose frequency (Hz) and level follow curves. */
export type Voice = Readonly<{ at: number; seconds: number; frequency: Curve; level: Curve; shape?: Shape }>;

/** White noise through a one-pole low-pass (`tone` 0..1: the higher, the brighter); `bright` keeps only what the low-pass removes (a cymbal's hiss). */
export type Burst = Readonly<{ at: number; seconds: number; level: Curve; tone: number; bright?: boolean; seed: number }>;

const NOISE_MODULUS = 2147483647;
const NOISE_MULTIPLIER = 16807;
// A little under −3 dBFS (0.708): every comedy sound is scaled so its loudest sample sits here.
const PEAK = 0.7;
const FADE_OUT_IN_SECONDS = 0.03;

const span = (target: Float32Array, at: number, seconds: number) => {
  const start = Math.round(at * SOUND_RATE);
  return { start, length: Math.max(0, Math.min(Math.round(seconds * SOUND_RATE), target.length - start)) };
};

/** A struck envelope: up in `attack` seconds, then down exponentially at `decay` per second. */
export const hit = (decay: number, attack = 0.002): Curve => (time) => Math.min(1, time / attack) * Math.exp(-decay * time);

export function addVoice(target: Float32Array, { at, seconds, frequency, level, shape = 'sine' }: Voice): void {
  let phase = 0;
  const { start, length } = span(target, at, seconds);
  for (let index = 0; index < length; index++) {
    const time = index / SOUND_RATE;
    phase += (2 * Math.PI * frequency(time)) / SOUND_RATE;
    target[start + index] += oscillator(phase, shape) * level(time);
  }
}

export function addBurst(target: Float32Array, { at, seconds, level, tone, bright = false, seed }: Burst): void {
  let state = seed;
  let low = 0;
  const { start, length } = span(target, at, seconds);
  for (let index = 0; index < length; index++) {
    state = (state * NOISE_MULTIPLIER) % NOISE_MODULUS;
    const noise = (state / NOISE_MODULUS) * 2 - 1;
    low += tone * (noise - low);
    target[start + index] += (bright ? noise - low : low) * level(index / SOUND_RATE);
  }
}

/** The sound faded out over its last 30 ms (no click at the cut) and scaled so its peak is at −3 dBFS. */
export function finished(samples: Float32Array): Float32Array {
  const fade = FADE_OUT_IN_SECONDS * SOUND_RATE;
  const faded = samples.map((sample, index) => sample * Math.min(1, (samples.length - index) / fade));
  const loudest = faded.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
  return faded.map((sample) => (sample * PEAK) / loudest);
}
