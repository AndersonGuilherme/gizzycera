// The kite notes and the gust of wind. Each kite note is a soft pop and a bell-like note; the twelve climb the major
// scale from C5, one per kite popping free. The gust is noise through a dark low-pass that opens and closes slowly,
// swelling in and out with a gentle flutter: no hard attack.
import { silence, SOUND_RATE } from './soundSynthesis.ts';
import { addVoice, finished, hit, type Curve } from './soundVoices.ts';

const C5 = 523.25;
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19] as const;
const NOTE_SECONDS = 0.55;

const scaled = (curve: Curve, amount: number): Curve => (time) => curve(time) * amount;
const steady = (frequency: number): Curve => () => frequency;

function kiteNote(semitones: number): Float32Array {
  const frequency = C5 * 2 ** (semitones / 12);
  const samples = silence(NOTE_SECONDS);
  addVoice(samples, { at: 0, seconds: 0.06, frequency: (time) => 300 + 6000 * time, level: scaled(hit(45), 0.5) });
  addVoice(samples, { at: 0.04, seconds: NOTE_SECONDS - 0.04, frequency: steady(frequency), level: scaled(hit(6, 0.006), 0.6) });
  addVoice(samples, { at: 0.04, seconds: NOTE_SECONDS - 0.04, frequency: steady(frequency * 2), level: scaled(hit(9, 0.006), 0.12) });
  return finished(samples);
}

const NOISE_MODULUS = 2147483647;
const NOISE_MULTIPLIER = 16807;
const GUST_SECONDS = 1.8;

// Noise through two low-passes in a row (a soft "whooo", not a hiss), opening and closing with the swell.
function gust(): Float32Array {
  const samples = silence(GUST_SECONDS);
  let seed = 53;
  const filtered = [0, 0];
  for (let index = 0; index < samples.length; index++) {
    seed = (seed * NOISE_MULTIPLIER) % NOISE_MODULUS;
    const swell = Math.sin((Math.PI * index) / samples.length);
    const cutoff = 0.006 + 0.04 * swell;
    filtered[0]! += cutoff * ((seed / NOISE_MODULUS) * 2 - 1 - filtered[0]!);
    filtered[1]! += cutoff * (filtered[0]! - filtered[1]!);
    samples[index] = filtered[1]! * swell * swell * (1 + 0.3 * Math.sin((2 * Math.PI * 1.7 * index) / SOUND_RATE));
  }
  return finished(samples);
}

const NOTES = Object.fromEntries(MAJOR_SCALE.map((semitones, index) => [`kite-note-${index + 1}`, () => kiteNote(semitones)]));

/** `kite-note-1` … `kite-note-12` (rising) and `whoosh-gust`. */
export const WIND_RECIPES: Readonly<Record<string, () => Float32Array>> = { ...NOTES, 'whoosh-gust': gust };
