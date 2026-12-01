// A crowd laughing in the next room: a murmur under three or four voices saying "ha ha ha". Each "ha" is a short buzz
// (a sawtooth whose pitch sags) with some breath, pushed through the vowel's formants; the whole is dulled and low.
import { bandpass, enveloped, lowpass, mixInto, noiseSource, normalised } from './soundFilters.ts';
import { silence, SOUND_RATE } from './soundSynthesis.ts';
import { finished, hit } from './soundVoices.ts';

type Laugher = Readonly<{ at: number; pitch: number; count: number; gap: number; level: number; seed: number }>;

const SECONDS = 2.2;
const HA_SECONDS = 0.14;
const LAUGHERS: readonly Laugher[] = [
  { at: 0.05, pitch: 190, count: 5, gap: 0.19, level: 1, seed: 81 },
  { at: 0.2, pitch: 240, count: 4, gap: 0.17, level: 0.8, seed: 82 },
  { at: 0.12, pitch: 135, count: 5, gap: 0.21, level: 0.9, seed: 83 },
  { at: 0.32, pitch: 290, count: 3, gap: 0.2, level: 0.6, seed: 84 },
];
// The vowel "a": formants near 800, 1300 and 2600 Hz, the first strongest.
const FORMANTS = [[800, 5, 1], [1300, 6, 0.6], [2600, 8, 0.25]] as const;

// One "ha" at second `at`: a falling sawtooth with breath, quick to start and to die away.
function addHa(target: Float32Array, { at, pitch }: Readonly<{ at: number; pitch: number }>, random: () => number): void {
  const start = Math.round(at * SOUND_RATE);
  const envelope = hit(24, 0.012);
  let phase = 0;
  for (let index = 0; index < HA_SECONDS * SOUND_RATE && start + index < target.length; index++) {
    const time = index / SOUND_RATE;
    phase += (pitch * (1 - 0.25 * (time / HA_SECONDS))) / SOUND_RATE;
    target[start + index]! += ((phase % 1) * 2 - 1 + 0.35 * random()) * envelope(time);
  }
}

function laugher({ at, pitch, count, gap, level, seed }: Laugher): Float32Array {
  const source = silence(SECONDS);
  const random = noiseSource(seed);
  for (let ha = 0; ha < count; ha++) addHa(source, { at: at + ha * gap * (0.9 + 0.1 * random()), pitch: pitch * (1 - 0.04 * ha) }, random);
  const voice = silence(SECONDS);
  FORMANTS.forEach(([centre, quality, share]) => mixInto(voice, bandpass(source, centre, quality), { gain: share }));
  return voice.map((sample) => sample * level);
}

// The murmur: noise through two vowel-like bands, swelling and ebbing at a syllable's pace.
function murmur(): Float32Array {
  const random = noiseSource(90);
  const noise = silence(SECONDS).map(random);
  const voice = bandpass(noise, 500, 1.2);
  mixInto(voice, bandpass(noise, 1400, 1.5), { gain: 0.6 });
  return enveloped(normalised(voice), (time) => 0.6 + 0.4 * Math.sin(2 * Math.PI * 3.3 * time));
}

/** `laughter-offscreen`: low in its own mix, dull as if behind a wall, fading in and out. */
export function laughter(): Float32Array {
  const crowd = silence(SECONDS);
  mixInto(crowd, murmur(), { gain: 0.35 });
  LAUGHERS.forEach((one) => mixInto(crowd, normalised(laugher(one)), { gain: one.level * 0.8 }));
  const faded = enveloped(lowpass(crowd, 3500), (time) => Math.min(1, time / 0.1, (SECONDS - time) / 0.5));
  return finished(faded);
}
