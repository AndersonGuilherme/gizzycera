// The play bakery's wet sounds, from tones and noise: hands washing with bubbles, a biscuit dunked in milk ("tchibum",
// small, tiny and big), a soggy biscuit falling apart ("ploft"), a bowl of cream turned over ("plof") and a drip ("plic").
import { bandpass, bump, enveloped, noiseSource, normalised } from './soundFilters.ts';
import { silence } from './soundSynthesis.ts';
import { addBurst, addVoice, finished, hit, type Curve } from './soundVoices.ts';

const scaled = (curve: Curve, amount: number): Curve => (time) => curve(time) * amount;

// One bubble: a short sine whose pitch rises fast, the way a bubble rings as it closes.
const addBubble = (samples: Float32Array, at: number, base: number) =>
  addVoice(samples, { at, seconds: 0.05, frequency: (time) => base * (1 + 6 * time), level: scaled(hit(60, 0.002), 0.5) });

/** Hands washing in a basin: water swishing under a few bubbles. */
function waterWash(): Float32Array {
  const samples = silence(1.3);
  const swish = normalised(bandpass(samples.map(noiseSource(171)), (time) => 700 + 300 * Math.sin(2 * Math.PI * 2.5 * time), 1.5));
  const random = noiseSource(172);
  for (let bubble = 0; bubble < 14; bubble++) addBubble(samples, 0.05 + 1.1 * Math.abs(random()), 600 + 500 * Math.abs(random()));
  const water = enveloped(swish, bump(0, 0.3, 1.3));
  return finished(samples.map((sample, index) => sample + 0.35 * water[index]!));
}

type Splash = Readonly<{ seconds: number; size: number; seed: number }>;

/** Something dropping into milk: a "bloop" falling in pitch, a spray of noise and, for a big one, drops after it. */
function splash({ seconds, size, seed }: Splash): Float32Array {
  const samples = silence(seconds);
  addVoice(samples, { at: 0.01, seconds: 0.18 * size, frequency: (time) => 300 + 700 * Math.exp(-25 * time / size), level: hit(14 / size, 0.003) });
  addBurst(samples, { at: 0.02, seconds: seconds - 0.05, level: scaled(hit(9 / size, 0.004), 0.55), tone: 0.35, bright: true, seed });
  const random = noiseSource(seed + 1);
  for (let drop = 0; drop < Math.round(4 * (size - 0.6)); drop++) addBubble(samples, 0.18 + (seconds - 0.35) * Math.abs(random()), 900 + 600 * Math.abs(random()));
  return finished(samples);
}

/** A soft wet thud sliding down in pitch: a soggy biscuit falling apart ("ploft"), or a bowl of cream turned over. */
function plop({ seconds, size, seed }: Splash): Float32Array {
  const samples = silence(seconds);
  addVoice(samples, { at: 0.01, seconds: seconds - 0.05, frequency: (time) => (95 + 90 * Math.exp(-12 * time)) / size, level: hit(9, 0.008) });
  addBurst(samples, { at: 0.01, seconds: seconds - 0.05, level: scaled(hit(12, 0.01), 0.4), tone: 0.08, seed });
  return finished(samples);
}

/** A single drop into milk: a quick rising "plic". */
function drip(): Float32Array {
  const samples = silence(0.35);
  addVoice(samples, { at: 0.01, seconds: 0.12, frequency: (time) => 700 + 9000 * time, level: hit(30, 0.002) });
  addBurst(samples, { at: 0.01, seconds: 0.2, level: scaled(hit(40, 0.002), 0.2), tone: 0.4, bright: true, seed: 181 });
  return finished(samples);
}

/** `water-wash`, `splash-small`, `splash-tiny`, `splash-big`, `plop-soft`, `plop-tiny`, `cream-plop` and `drip`. */
export const KITCHEN_SPLASH_RECIPES: Readonly<Record<string, () => Float32Array>> = {
  'water-wash': waterWash,
  'splash-small': () => splash({ seconds: 0.5, size: 1, seed: 191 }),
  'splash-tiny': () => splash({ seconds: 0.35, size: 0.7, seed: 193 }),
  'splash-big': () => splash({ seconds: 0.75, size: 1.6, seed: 195 }),
  'plop-soft': () => plop({ seconds: 0.7, size: 1, seed: 197 }),
  'plop-tiny': () => plop({ seconds: 0.45, size: 0.7, seed: 198 }),
  'cream-plop': () => plop({ seconds: 0.7, size: 1.3, seed: 199 }),
  drip,
};
