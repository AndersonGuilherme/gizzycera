// The bells of the town: a bronze strike is a stack of inharmonic partials (the hum an octave under the prime, the prime,
// the minor third that makes a bell sound like a bell, the fifth, the nominal and a few more), each ringing out at
// its own rate, plus a tiny click of the clapper. Far bells are the same strike, darker, with a soft late echo.
import { silence } from './soundSynthesis.ts';
import { lowpass, mixInto, steady } from './soundFilters.ts';
import { addBurst, addVoice, finished, hit, type Curve } from './soundVoices.ts';

type Partial = readonly [ratio: number, level: number, decay: number];
type Stroke = Readonly<{ at: number; root: number; level: number; bright?: number }>;

const PARTIALS: readonly Partial[] = [
  [0.5, 0.7, 1.0], [1, 0.9, 1.3], [1.2, 0.55, 1.7], [1.5, 0.4, 2.1], [2, 0.6, 2.5], [2.5, 0.25, 3.2], [3, 0.2, 4.2], [4.1, 0.1, 5.5],
];
const UPPER_PARTIALS_FROM = 4;
const scaled = (curve: Curve, amount: number): Curve => (time) => curve(time) * amount;

// One stroke at second `at`: the hum and the prime come twice, a hair apart, so they beat slowly like cast bronze.
function strike(target: Float32Array, { at, root, level, bright = 1 }: Stroke): void {
  PARTIALS.forEach(([ratio, partial, decay], index) => {
    const gain = level * partial * (index >= UPPER_PARTIALS_FROM ? bright : 1);
    const voice = (detune: number, share: number) => addVoice(target, { at, seconds: 5, frequency: steady(root * ratio * detune), level: scaled(hit(decay, 0.002), gain * share) });
    voice(1, 1);
    if (index < 2) voice(1.004, 0.5);
  });
  addBurst(target, { at, seconds: 0.03, level: scaled(hit(150, 0.0005), level * 0.5), tone: 0.6, seed: 61 });
}

const strokes = (seconds: number, list: readonly Stroke[]): Float32Array => {
  const samples = silence(seconds);
  list.forEach((stroke) => strike(samples, stroke));
  return samples;
};

// The far bell: two low-passes make it dull, and a quieter copy of it comes back late.
function far(): Float32Array {
  const dull = lowpass(lowpass(strokes(3.4, [{ at: 0, root: 392, level: 1 }]), 900), 900);
  mixInto(dull, dull.slice(), { at: 0.8, gain: 0.28 });
  return finished(dull);
}

// The dawn bell: two slow strokes at mid distance. The noon bell: three brighter strokes, one every 1.1 s.
const prime = () => finished(lowpass(strokes(5, [{ at: 0, root: 330, level: 1 }, { at: 2.2, root: 330, level: 0.85 }]), 2500));
const sext = () => finished(strokes(4.4, [0, 1.1, 2.2].map((at, index) => ({ at, root: 523, level: 1 - index * 0.04, bright: 1.5 }))));

/** `bell-near`, `bell-far`, `bell-prime` and `bell-sext`. */
export const BELL_RECIPES: Readonly<Record<string, () => Float32Array>> = {
  'bell-near': () => finished(strokes(3, [{ at: 0, root: 392, level: 1 }])),
  'bell-far': far,
  'bell-prime': prime,
  'bell-sext': sext,
};
