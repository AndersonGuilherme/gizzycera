// The play bakery's wood and toy sounds, all from tones, clicks and noise: a wobbly table's "toc-toc", the click of a
// pebble fitting under a leg, a cherry rolling, a soft creak and a slide whistle ("fiuuu").
import { bandpass, bump, enveloped, noiseSource, normalised } from './soundFilters.ts';
import { silence, SOUND_RATE } from './soundSynthesis.ts';
import { addBurst, addVoice, finished, hit, type Curve } from './soundVoices.ts';

const scaled = (curve: Curve, amount: number): Curve => (time) => curve(time) * amount;

// A light wooden knock: a short thump near 180 Hz, a woody partial a little over 500 Hz and the tap's click.
function addKnock(samples: Float32Array, at: number, seed: number): void {
  addVoice(samples, { at, seconds: 0.25, frequency: (time) => 160 + 60 * Math.exp(-60 * time), level: hit(30, 0.002) });
  addVoice(samples, { at, seconds: 0.15, frequency: () => 540, level: scaled(hit(55, 0.001), 0.45) });
  addBurst(samples, { at, seconds: 0.02, level: scaled(hit(260, 0.0003), 0.5), tone: 0.6, seed });
}

/** The table's "toc-toc": two knocks, the second a little softer, as it rocks on its short leg and back. */
function tableKnock(): Float32Array {
  const samples = silence(0.75);
  addKnock(samples, 0.01, 131);
  const second = silence(0.75);
  addKnock(second, 0.27, 132);
  return finished(samples.map((sample, index) => sample + 0.8 * second[index]!));
}

/** Something small snapping into place: a sharp click, then a tiny wooden tock. */
function clickFit(): Float32Array {
  const samples = silence(0.4);
  addBurst(samples, { at: 0.01, seconds: 0.012, level: hit(400, 0.0002), tone: 0.9, seed: 141 });
  addVoice(samples, { at: 0.01, seconds: 0.05, frequency: () => 1900, level: scaled(hit(120, 0.0005), 0.5) });
  addVoice(samples, { at: 0.06, seconds: 0.2, frequency: () => 420, level: scaled(hit(45, 0.002), 0.6) });
  return finished(samples);
}

// A cherry rolling a little way down a slope of cream: soft ticks closer and closer, then further apart as it stops.
const ROLL_TICKS = [0.02, 0.12, 0.2, 0.27, 0.33, 0.39, 0.46, 0.55, 0.67] as const;
function rollSmall(): Float32Array {
  const samples = silence(0.9);
  ROLL_TICKS.forEach((at, tick) => addVoice(samples, { at, seconds: 0.06, frequency: () => 900 + 40 * tick, level: scaled(hit(90, 0.001), 1 - tick * 0.07) }));
  addBurst(samples, { at: 0, seconds: 0.8, level: scaled(bump(0, 0.3, 0.8), 0.12), tone: 0.05, seed: 151 });
  return finished(samples);
}

// A small slow creak: an uneven pulse train between 70 and 150 Hz through a wooden resonance, swelling and fading.
function creakPulses(seconds: number): Float32Array {
  const pulses = silence(seconds);
  const random = noiseSource(161);
  for (let position = 0.03; position < seconds - 0.05; position += (1 + 0.5 * Math.abs(random())) / (70 + 80 * Math.sin((Math.PI * position) / seconds))) {
    pulses[Math.round(position * SOUND_RATE)] = 0.6 + 0.4 * Math.abs(random());
  }
  return pulses;
}
function creakSoft(): Float32Array {
  const pulses = creakPulses(1.1);
  const wood = normalised(bandpass(pulses, 380, 8));
  return finished(enveloped(wood, bump(0, 0.6, 1.1)));
}

/** A slide whistle going down, with a little wobble: "fiuuu". */
function slideWhistle(): Float32Array {
  const samples = silence(1.3);
  const pitch: Curve = (time) => (1250 - 650 * Math.min(1, time / 1.2)) * (1 + 0.015 * Math.sin(2 * Math.PI * 6 * time));
  addVoice(samples, { at: 0, seconds: 1.3, frequency: pitch, level: bump(0, 0.12, 1.3) });
  addVoice(samples, { at: 0, seconds: 1.3, frequency: scaled(pitch, 2), level: scaled(bump(0, 0.12, 1.3), 0.12) });
  return finished(samples);
}

/** `table-knock`, `click-fit`, `roll-small`, `creak-soft` and `slide-whistle`. */
export const KITCHEN_KNOCK_RECIPES: Readonly<Record<string, () => Float32Array>> = {
  'table-knock': tableKnock,
  'click-fit': clickFit,
  'roll-small': rollSmall,
  'creak-soft': creakSoft,
  'slide-whistle': slideWhistle,
};
