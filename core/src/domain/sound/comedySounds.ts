// The comedy sound effects, synthesized from tones and noise bursts (soundVoices.ts): a spring, a coin, a notification,
// a gong, the "ba-dum-tss" after a joke and a drum roll. Each lasts at most 2 s and peaks at −3 dBFS.
import { silence } from './soundSynthesis.ts';
import { addBurst, addVoice, finished, hit, type Burst, type Voice } from './soundVoices.ts';

type Parts = Readonly<{ voices?: readonly Voice[]; bursts?: readonly Burst[] }>;

function made(seconds: number, { voices = [], bursts = [] }: Parts): Float32Array {
  const samples = silence(seconds);
  voices.forEach((voice) => addVoice(samples, voice));
  bursts.forEach((burst) => addBurst(samples, burst));
  return finished(samples);
}

const steady = (frequency: number) => () => frequency;
const scaled = (curve: (time: number) => number, amount: number) => (time: number) => curve(time) * amount;

// A spring: a twangy tone falling in pitch while it wobbles, the wobble dying out.
const springPitch = (time: number) => (260 - 140 * Math.min(1, time / 0.8)) * (1 + 0.3 * Math.exp(-3 * time) * Math.sin(2 * Math.PI * 15 * time));
const boing = () => made(0.85, { voices: [
  { at: 0, seconds: 0.85, frequency: springPitch, level: hit(3.5, 0.005), shape: 'triangle' },
  { at: 0, seconds: 0.85, frequency: scaled(springPitch, 2), level: scaled(hit(6, 0.005), 0.25) },
] });

// Two quick notes, the second one ringing: B5, then E6.
const coin = () => made(0.6, { voices: [
  { at: 0, seconds: 0.08, frequency: steady(988), level: hit(4), shape: 'triangle' },
  { at: 0.08, seconds: 0.52, frequency: steady(1319), level: hit(6), shape: 'triangle' },
  { at: 0.08, seconds: 0.52, frequency: steady(2638), level: scaled(hit(9), 0.15) },
] });

// Two soft rising "bloops", like a phone's message tone.
type Glide = Readonly<{ at: number; seconds: number; from: number; to: number }>;
const bloop = ({ at, seconds, from, to }: Glide): Voice =>
  ({ at, seconds, frequency: (time) => from + (to - from) * Math.min(1, time / 0.05), level: hit(9, 0.006) });
const notify = () => made(0.5, { voices: [bloop({ at: 0, seconds: 0.14, from: 660, to: 784 }), bloop({ at: 0.13, seconds: 0.37, from: 988, to: 1175 })] });

// A struck metal disc: a low inharmonic partial series that rings long, a little shimmer, and the mallet's thud.
const GONG_PARTIALS: readonly (readonly [number, number, number])[] = [[1, 1, 1.4], [1.52, 0.6, 1.9], [2.03, 0.5, 2.4], [2.71, 0.35, 3], [3.36, 0.25, 3.8], [4.22, 0.18, 5]];
const shimmer = (frequency: number) => (time: number) => frequency * (1 + 0.004 * Math.sin(2 * Math.PI * 3 * time));
const gong = () => made(2, {
  voices: GONG_PARTIALS.map(([ratio, amount, decay]) => ({ at: 0, seconds: 2, frequency: shimmer(98 * ratio), level: scaled(hit(decay, 0.012), amount) })),
  bursts: [{ at: 0, seconds: 0.15, level: scaled(hit(30), 0.8), tone: 0.08, seed: 11 }],
});

// A drum stroke: a falling pitch (the skin) and a short noise (the snare wires).
type Stroke = Readonly<{ at: number; pitch: number; level: number; seed: number }>;
const stroke = ({ at, pitch, level, seed }: Stroke): Parts => ({
  voices: [{ at, seconds: 0.3, frequency: (time) => pitch + 1.2 * pitch * Math.exp(-25 * time), level: scaled(hit(14), level) }],
  bursts: [{ at, seconds: 0.12, level: scaled(hit(35), level * 0.6), tone: 0.45, seed }],
});
const cymbal = (at: number, seconds: number, seed: number): Burst => ({ at, seconds, level: scaled(hit(3.2), 0.9), tone: 0.35, bright: true, seed });

const together = (parts: readonly Parts[]): Parts => ({ voices: parts.flatMap((part) => part.voices ?? []), bursts: parts.flatMap((part) => part.bursts ?? []) });

// "Ba-dum-tss": two drum strokes, the second lower, then the cymbal.
const rimshot = () => {
  const drums = together([stroke({ at: 0, pitch: 180, level: 0.8, seed: 13 }), stroke({ at: 0.17, pitch: 110, level: 1, seed: 17 })]);
  return made(1.6, { voices: drums.voices, bursts: [...(drums.bursts ?? []), cymbal(0.42, 1.18, 19)] });
};

// A snare roll that grows for 1.45 s, then a crash.
const ROLL_STROKES = 30;
const ROLL = [...Array(ROLL_STROKES).keys()].map((index) => stroke({
  at: index * 0.05, pitch: 190 + (index % 2) * 12, level: 0.25 + 0.75 * (index / ROLL_STROKES), seed: 23 + index,
}));
const drumroll = () => {
  const roll = together([...ROLL, stroke({ at: 1.5, pitch: 70, level: 1, seed: 29 })]);
  return made(2, { voices: roll.voices, bursts: [...(roll.bursts ?? []), cymbal(1.5, 0.5, 31)] });
};

/** The comedy sounds by name. */
export const COMEDY_RECIPES: Readonly<Record<string, () => Float32Array>> = { boing, coin, notify, gong, rimshot, drumroll };
