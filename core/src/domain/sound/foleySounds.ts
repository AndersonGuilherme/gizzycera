// The small sounds of the medieval story, all from noise, clicks and a few tones: plastic crackling, a crowd laughing
// next door, a breath turning into a flame, a wooden press creaking, air whistling through a gap, three knocks.
import { bandpass, bump, enveloped, lowpass, noiseSource, normalised, steady } from './soundFilters.ts';
import { laughter } from './laughterSounds.ts';
import { silence, SOUND_RATE } from './soundSynthesis.ts';
import { addBurst, addVoice, finished, hit, type Curve } from './soundVoices.ts';

const scaled = (curve: Curve, amount: number): Curve => (time) => curve(time) * amount;
const unit = (random: () => number): number => (random() + 1) / 2;

// Random clicks: in each burst the chance of a click per sample swells and fades, and each click has a random sign and size.
type Burst = Readonly<{ at: number; seconds: number; density: number; seed: number }>;
const BURSTS: readonly Burst[] = [{ at: 0.02, seconds: 0.32, density: 0.005, seed: 71 }, { at: 0.5, seconds: 0.25, density: 0.004, seed: 72 }];
function addClicks(target: Float32Array, { at, seconds, density, seed }: Burst): void {
  const random = noiseSource(seed);
  const start = Math.round(at * SOUND_RATE);
  const length = Math.round(seconds * SOUND_RATE);
  for (let index = 0; index < length; index++) target[start + index] = unit(random) < density * Math.sin((Math.PI * index) / length) ? random() : 0;
}
function plasticCrackle(): Float32Array {
  const clicks = silence(0.9);
  BURSTS.forEach((burst) => addClicks(clicks, burst));
  return finished(bandpass(clicks, 3500, 1.2));
}

// A breath (noise around 1.1 kHz) that swells and dies, and under it a flame roar (noise low-passed at 600 Hz,
// flickering slowly) that swells later and lasts longer.
function flameBlow(): Float32Array {
  const noise = (seed: number) => silence(2.4).map(noiseSource(seed));
  const breath = enveloped(normalised(bandpass(noise(101), 1100, 0.8)), bump(0, 0.8, 1.4));
  const flicker = lowpass(noise(103), 20);
  const roar = normalised(lowpass(noise(102), 600)).map((sample, index) => sample * Math.max(0.2, 1 + 12 * flicker[index]!));
  const flame = enveloped(roar, bump(0.5, 1.3, 2.4));
  return finished(breath.map((sample, index) => sample * 0.6 + flame[index]!));
}

// Stick-slip: a pulse train that glides between 80 and 200 Hz, uneven in size and spacing, now and then a longer
// stick before the next slip, through two wooden resonances.
function pulseTrain(seconds: number): Float32Array {
  const pulses = silence(seconds);
  const random = noiseSource(97);
  for (let position = 0.02; position < seconds - 0.05; ) {
    pulses[Math.round(position * SOUND_RATE)] = 0.6 + 0.4 * unit(random);
    const rate = 80 + 120 * Math.sin((Math.PI * position) / seconds);
    position += ((random() > 0.5 ? 3 : 1) * (0.8 + 0.4 * unit(random))) / rate;
  }
  return pulses;
}
function pressCreak(): Float32Array {
  const pulses = pulseTrain(1.8);
  const high = bandpass(pulses, 760, 9);
  const wood = normalised(bandpass(pulses, 330, 7).map((sample, index) => sample + 0.6 * high[index]!));
  return finished(enveloped(wood, bump(0, 0.9, 1.8)));
}

// Narrow band-pass noise that glides a little upward, with a whisper of breath around it.
function airWhistle(): Float32Array {
  const noise = silence(1.5).map(noiseSource(111));
  const tone = normalised(bandpass(noise, (time) => 1780 + 80 * (time / 1.5), 45));
  const breath = normalised(bandpass(noise, 1800, 1.5));
  return finished(enveloped(tone.map((sample, index) => sample + 0.15 * breath[index]!), bump(0, 0.35, 1.5)));
}

// A knock: a damped thump near 120 Hz, a woody partial over it and a short click of the knuckle. Three, a little uneven.
const KNOCKS = [{ at: 0.01, level: 1 }, { at: 0.33, level: 0.9 }, { at: 0.63, level: 1 }] as const;
function doorKnock(): Float32Array {
  const samples = silence(1.3);
  KNOCKS.forEach(({ at, level }, knock) => {
    addVoice(samples, { at, seconds: 0.4, frequency: (time) => 95 + 25 * Math.exp(-40 * time), level: scaled(hit(26, 0.002), level) });
    addVoice(samples, { at, seconds: 0.2, frequency: steady(310), level: scaled(hit(45, 0.002), level * 0.35) });
    addBurst(samples, { at, seconds: 0.025, level: scaled(hit(220, 0.0003), level * 0.5), tone: 0.5, seed: 121 + knock });
  });
  return finished(samples);
}

/** `plastic-crackle`, `laughter-offscreen`, `flame-blow`, `press-creak`, `air-whistle` and `door-knock`. */
export const FOLEY_RECIPES: Readonly<Record<string, () => Float32Array>> = {
  'plastic-crackle': plasticCrackle,
  'laughter-offscreen': laughter,
  'flame-blow': flameBlow,
  'press-creak': pressCreak,
  'air-whistle': airWhistle,
  'door-knock': doorKnock,
};
