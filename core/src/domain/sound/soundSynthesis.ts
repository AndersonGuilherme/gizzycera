// The building blocks of the synthesized sound effects: a tone with an attack/decay envelope and a pitch sweep.
// The arithmetic and its order are the motor's scripts/sfx.ts, so the motor sounds come out byte for byte.
export const SOUND_RATE = 48000;

export type Shape = 'sine' | 'triangle';
/** A tone with an attack/decay envelope; its frequency goes from `from` to `to` over `seconds`. */
export type Tone = Readonly<{ at: number; seconds: number; from: number; to: number; amplitude: number; decay?: number; shape?: Shape }>;

const ATTACK_IN_SECONDS = 0.004;

export const silence = (seconds: number): Float32Array => new Float32Array(Math.round(seconds * SOUND_RATE));

export function oscillator(phase: number, shape: Shape): number {
  if (shape === 'sine') return Math.sin(phase);
  return (2 / Math.PI) * Math.asin(Math.sin(phase));
}

export function addTone(target: Float32Array, { at, seconds, from, to, amplitude, decay = 8, shape = 'sine' }: Tone): void {
  let phase = 0;
  const start = Math.round(at * SOUND_RATE);
  const length = Math.round(seconds * SOUND_RATE);
  for (let index = 0; index < length && start + index < target.length; index++) {
    const time = index / SOUND_RATE;
    const progress = index / length;
    phase += (2 * Math.PI * (from + (to - from) * progress)) / SOUND_RATE;
    const envelope = Math.min(1, time / ATTACK_IN_SECONDS) * Math.exp(-decay * time);
    target[start + index] += oscillator(phase, shape) * envelope * amplitude;
  }
}

export function withTones(seconds: number, tones: readonly Tone[]): Float32Array {
  const samples = silence(seconds);
  tones.forEach((tone) => addTone(samples, tone));
  return samples;
}
