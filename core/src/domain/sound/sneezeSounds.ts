// The sneezes, cartoonish rather than gross: a "tch" (a short burst of hiss), a sung vowel whose pitch falls
// ("i!", "choo", "CHOOO") and a breath under it. The bigger the sneeze, the louder the burst, the lower and longer the
// vowel and the breath; the big one also has a low thump (the explosion) and a cartoon wobble in its vowel.
import { silence } from './soundSynthesis.ts';
import { addBurst, addVoice, finished, hit, type Burst, type Curve, type Voice } from './soundVoices.ts';

type Parts = Readonly<{ voices: readonly Voice[]; bursts: readonly Burst[] }>;
type Sneeze = Readonly<{ seconds: number; burst: number; vowel: Readonly<{ from: number; to: number; seconds: number; decay: number; level: number }>; breath: number }>;

function made(seconds: number, { voices, bursts }: Parts): Float32Array {
  const samples = silence(seconds);
  voices.forEach((voice) => addVoice(samples, voice));
  bursts.forEach((burst) => addBurst(samples, burst));
  return finished(samples);
}

const scaled = (curve: Curve, amount: number): Curve => (time) => curve(time) * amount;
const falling = (from: number, to: number, seconds: number): Curve => (time) => from + (to - from) * Math.min(1, time / seconds);
// The big sneeze's vowel wobbles like a cartoon spring for its first half second.
const wobbling = (pitch: Curve): Curve => (time) => pitch(time) * (1 + 0.08 * Math.sin(2 * Math.PI * 9 * time) * Math.exp(-3 * time));

// The vowel: a triangle at the falling pitch with a little of its octave, starting just after the "tch".
function vowel(sneeze: Sneeze, wobble: boolean): Voice[] {
  const { from, to, seconds, decay, level } = sneeze.vowel;
  const pitch = wobble ? wobbling(falling(from, to, seconds)) : falling(from, to, seconds);
  const length = sneeze.seconds - 0.05;
  return [
    { at: 0.05, seconds: length, frequency: pitch, level: scaled(hit(decay, 0.015), level), shape: 'triangle' },
    { at: 0.05, seconds: length, frequency: scaled(pitch, 2), level: scaled(hit(decay * 1.6, 0.015), level * 0.2) },
  ];
}

// The "tch" at the start: hiss between about 1.5 and 6 kHz (two low-passes of the same noise, one taken from the other),
// the loudest moment. Then the breath under the vowel, darker and longer the bigger the sneeze.
function tch(sneeze: Sneeze): Burst[] {
  const seconds = 0.08 + sneeze.burst * 0.12;
  const level = scaled(hit(30 - sneeze.burst * 18, 0.003), 2.2 + sneeze.burst * 1.2);
  return [{ at: 0, seconds, level, tone: 0.55, seed: 41 }, { at: 0, seconds, level: scaled(level, -1), tone: 0.18, seed: 41 }];
}

const bursts = (sneeze: Sneeze): Burst[] => [
  ...tch(sneeze),
  { at: 0.04, seconds: sneeze.seconds - 0.04, level: scaled(hit(9 - sneeze.burst * 6, 0.01), sneeze.breath), tone: 0.25 - sneeze.burst * 0.1, seed: 43 },
];

const TINY: Sneeze = { seconds: 0.45, burst: 0, vowel: { from: 1100, to: 760, seconds: 0.3, decay: 9, level: 0.4 }, breath: 0.3 };
const SMALL: Sneeze = { seconds: 0.75, burst: 0.4, vowel: { from: 520, to: 330, seconds: 0.5, decay: 5, level: 0.45 }, breath: 0.4 };
const BIG: Sneeze = { seconds: 1.15, burst: 1, vowel: { from: 380, to: 170, seconds: 0.9, decay: 2.6, level: 0.5 }, breath: 0.55 };

// The explosion of the big one: a low, short thump under the "tch".
const THUMP: Burst = { at: 0.01, seconds: 0.22, level: scaled(hit(16, 0.002), 1.2), tone: 0.04, seed: 47 };

const sneeze = (shape: Sneeze, extra: readonly Burst[] = [], wobble = false) => () =>
  made(shape.seconds, { voices: vowel(shape, wobble), bursts: [...bursts(shape), ...extra] });

/** The sneezes by name: `sneeze-tiny` (a little "tchi!"), `sneeze-small` ("a-tchoo") and `sneeze-big` (explosive). */
export const SNEEZE_RECIPES: Readonly<Record<string, () => Float32Array>> = {
  'sneeze-tiny': sneeze(TINY),
  'sneeze-small': sneeze(SMALL),
  'sneeze-big': sneeze(BIG, [THUMP], true),
};
