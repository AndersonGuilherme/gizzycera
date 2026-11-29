// Speeds a voice up (or slows it down) keeping its pitch (WSOLA): overlapping windowed frames are read at one hop
// and laid at another; each frame is nudged to the spot that best continues the waveform of the one before,
// so the cycles line up and the overlap-add does not smear (no phasiness) or click.
import { DomainError } from '../DomainError.ts';
import { Audio } from './Audio.ts';

const FRAME_SECONDS = 0.03;
const TOLERANCE_SECONDS = 0.01;
const SMALLEST_WEIGHT = 1e-6;

type Plan = Readonly<{ samples: Float32Array; frame: number; hop: number; tolerance: number; window: Float32Array }>;
type Output = Readonly<{ sum: Float32Array; weight: Float32Array }>;

// Periodic Hann: copies half a frame apart add up to exactly 1.
function hannWindow(length: number): Float32Array {
  return Float32Array.from({ length }, (_value, at) => 0.5 - 0.5 * Math.cos((2 * Math.PI * at) / length));
}

// The input followed by silence, so frames near the end can be read whole.
function padded(samples: Float32Array, extra: number): Float32Array {
  const copy = new Float32Array(samples.length + extra);
  copy.set(samples);
  return copy;
}

// How alike two stretches of `length` samples are (normalised cross-correlation, -1 to 1).
function similarity(samples: Float32Array, starts: Readonly<{ at: number; reference: number }>, length: number): number {
  let [product, energy, reference] = [0, 0, 0];
  for (let index = 0; index < length; index++) {
    const [candidate, natural] = [samples[starts.at + index], samples[starts.reference + index]];
    product += candidate * natural;
    energy += candidate * candidate;
    reference += natural * natural;
  }
  return product / Math.sqrt(energy * reference + 1e-12);
}

// The frame start within the tolerance of `nominal` whose opening best matches the natural continuation.
function bestStart(plan: Plan, nominal: number, natural: number): number {
  const [from, to] = [Math.max(0, nominal - plan.tolerance), nominal + plan.tolerance];
  let [best, bestScore] = [nominal, -Infinity];
  for (let at = from; at <= to; at++) {
    const score = similarity(plan.samples, { at, reference: natural }, plan.hop);
    [best, bestScore] = score > bestScore ? [at, score] : [best, bestScore];
  }
  return best;
}

function overlapAdd(output: Output, plan: Plan, place: Readonly<{ from: number; to: number }>): void {
  for (let offset = 0; offset < plan.frame; offset++) {
    const weight = plan.window[offset];
    output.sum[place.to + offset] += plan.samples[place.from + offset] * weight;
    output.weight[place.to + offset] += weight;
  }
}

function planOf(audio: Audio): Plan {
  const frame = 2 * Math.round((FRAME_SECONDS * audio.rate()) / 2);
  const tolerance = Math.round(TOLERANCE_SECONDS * audio.rate());
  const samples = padded(audio.samples(), 2 * frame + 2 * tolerance);
  return { samples, frame, hop: frame / 2, tolerance, window: hannWindow(frame) };
}

function validSpeed(speed: number): number {
  if (!(speed > 0) || !Number.isFinite(speed)) throw new DomainError(`velocidade ${speed} inválida (use um número maior que 0)`);
  return speed;
}

/** The audio played `speed` times faster (shorter when above 1) at the same pitch; 1 gives the same audio. */
export function stretched(audio: Audio, speed: number): Audio {
  if (validSpeed(speed) === 1) return audio;
  const plan = planOf(audio);
  if (audio.samples().length < 2 * plan.frame) return audio;
  const length = Math.round(audio.samples().length / speed);
  const output = { sum: new Float32Array(length + plan.frame), weight: new Float32Array(length + plan.frame) };
  let from = 0;
  for (let to = 0; to < length; to += plan.hop) {
    from = to === 0 ? 0 : bestStart(plan, Math.round(to * speed), from + plan.hop);
    overlapAdd(output, plan, { from, to });
  }
  const normalised = output.sum.subarray(0, length).map((sum, at) => (output.weight[at] > SMALLEST_WEIGHT ? sum / output.weight[at] : 0));
  return Audio.of(normalised, audio.rate());
}
