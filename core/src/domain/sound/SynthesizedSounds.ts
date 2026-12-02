// The sound effects of the scripts, synthesized (no third-party file, no license to check). Port of the motor's
// scripts/sfx.ts: the same arithmetic in the same order, so `gizzy sounds` writes the committed files byte for byte.
// The comedy sounds (boing, coin…), the sneezes, the kite notes, the gust, the bells, the foley and the play bakery's
// sounds are new, made the same way.
import { BELL_RECIPES } from './bellSounds.ts';
import { COMEDY_RECIPES } from './comedySounds.ts';
import { FOLEY_RECIPES } from './foleySounds.ts';
import { KITCHEN_KNOCK_RECIPES } from './kitchenKnocks.ts';
import { KITCHEN_SPLASH_RECIPES } from './kitchenSplashes.ts';
import { SNEEZE_RECIPES } from './sneezeSounds.ts';
import { WIND_RECIPES } from './windSounds.ts';
import { silence, withTones, type Tone } from './soundSynthesis.ts';

export { SOUND_RATE } from './soundSynthesis.ts';

const NOISE_MODULUS = 2147483647;
const NOISE_MULTIPLIER = 16807;
const NOISE_SEED = 7;

// Noise through a low-pass whose cutoff rises and falls: a "whoosh".
function addWhoosh(target: Float32Array, amplitude: number): void {
  let filtered = 0;
  let seed = NOISE_SEED;
  const length = target.length;
  for (let index = 0; index < length; index++) {
    seed = (seed * NOISE_MULTIPLIER) % NOISE_MODULUS;
    const noise = (seed / NOISE_MODULUS) * 2 - 1;
    const progress = index / length;
    const cutoff = 0.02 + 0.25 * Math.sin(Math.PI * progress);
    filtered += cutoff * (noise - filtered);
    target[index] += filtered * amplitude * Math.sin(Math.PI * progress);
  }
}

function whoosh(): Float32Array {
  const samples = silence(0.4);
  addWhoosh(samples, 2.2);
  return samples;
}

// Nine dings that get closer and closer, in three pitches: a pile of notifications.
const DING_PILE: readonly Tone[] = [...Array(9).keys()].map((ding) => {
  const frequency = 1318 + (ding % 3) * 120;
  return { at: 2.2 * Math.pow(ding / 9, 1.6), seconds: 0.4, from: frequency, to: frequency, amplitude: 0.32, decay: 10 };
});

const CHORD: readonly Tone[] = [523, 659, 784].map((frequency, note) => ({
  at: note * 0.09, seconds: 0.45, from: frequency, to: frequency, amplitude: 0.38, decay: 7,
}));

const RECIPES: Readonly<Record<string, () => Float32Array>> = {
  pop: () => withTones(0.18, [{ at: 0, seconds: 0.18, from: 520, to: 880, amplitude: 0.7, decay: 28 }]),
  whoosh,
  ding: () => withTones(0.6, [
    { at: 0, seconds: 0.6, from: 1318, to: 1318, amplitude: 0.45, decay: 7 },
    { at: 0, seconds: 0.6, from: 1976, to: 1976, amplitude: 0.18, decay: 9 },
  ]),
  dings: () => withTones(2.6, DING_PILE),
  error: () => withTones(0.55, [
    { at: 0, seconds: 0.22, from: 330, to: 300, amplitude: 0.45, decay: 6, shape: 'triangle' },
    { at: 0.22, seconds: 0.32, from: 247, to: 220, amplitude: 0.45, decay: 6, shape: 'triangle' },
  ]),
  success: () => withTones(0.7, CHORD),
  tick: () => withTones(0.08, [{ at: 0, seconds: 0.08, from: 1800, to: 1500, amplitude: 0.4, decay: 60 }]),
  ...COMEDY_RECIPES,
  ...SNEEZE_RECIPES,
  ...WIND_RECIPES,
  ...BELL_RECIPES,
  ...FOLEY_RECIPES,
  ...KITCHEN_KNOCK_RECIPES,
  ...KITCHEN_SPLASH_RECIPES,
};

const clipped = (samples: Float32Array) => samples.map((sample) => Math.max(-1, Math.min(1, sample)));

/** Each script sound (`pop`, `whoosh`...) as mono samples at `SOUND_RATE`, clipped to -1..1. */
export function synthesizedSounds(): Record<string, Float32Array> {
  return Object.fromEntries(Object.entries(RECIPES).map(([name, make]) => [name, clipped(make())]));
}

/** One script sound, the same samples as in the whole set. */
export function synthesizedSound(name: string): Float32Array {
  const make = RECIPES[name];
  if (make === undefined) throw new Error(`o efeito sonoro "${name}" não existe`);
  return clipped(make());
}
