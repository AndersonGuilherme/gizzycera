import { DUCKED_VOLUME, DUCK_DOWN_S, DUCK_UP_S, FADE_IN_S, FADE_OUT_S, type SpeechSpan } from './MusicSettings.ts';

type Point = readonly [number, number];

const toFrames = (seconds: number, fps: number) => Math.max(1, Math.round(seconds * fps));
const round4 = (value: number) => Math.round(value * 10000) / 10000;

/** Linear interpolation over points with strictly increasing frames; flat outside them. */
function valueAt(points: readonly Point[], frame: number): number {
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (frame <= first[0]) return first[1];
  if (frame >= last[0]) return last[1];
  const next = points.findIndex(([pointFrame]) => pointFrame >= frame);
  const [frame0, value0] = points[next - 1]!;
  const [frame1, value1] = points[next]!;
  return value0 + ((value1 - value0) * (frame - frame0)) / (frame1 - frame0);
}

/** Speech spans widened by the ramps; spans whose ramps would meet become one duck. */
function duckRegions(speech: readonly SpeechSpan[], down: number, up: number): SpeechSpan[] {
  const sorted = speech.filter((span) => span.to > span.from).sort((left, right) => left.from - right.from);
  return sorted.reduce<SpeechSpan[]>((regions, span) => {
    const last = regions[regions.length - 1];
    const joins = last !== undefined && span.from - down <= last.to + up;
    return joins ? [...regions.slice(0, -1), { from: last.from, to: Math.max(last.to, span.to) }] : [...regions, span];
  }, []);
}

function duckPoints(base: number, speech: readonly SpeechSpan[], fps: number): Point[] {
  const down = toFrames(DUCK_DOWN_S, fps);
  const up = toFrames(DUCK_UP_S, fps);
  const duck = Math.min(base, DUCKED_VOLUME);
  const points = duckRegions(speech, down, up).flatMap(({ from, to }): Point[] => [[from - down, base], [from, duck], [to, duck], [to + up, base]]);
  return points.length > 0 ? points : [[0, base]];
}

/** Fade lengths in frames, shrunk together when the span is too short for both. */
function fadeLengths(frames: number, fps: number): [number, number] {
  const fadeIn = toFrames(FADE_IN_S, fps);
  const fadeOut = toFrames(FADE_OUT_S, fps);
  const scale = Math.min(1, frames / (fadeIn + fadeOut));
  return [Math.round(fadeIn * scale), Math.round(fadeOut * scale)];
}

const ramp = (distance: number, length: number) => (length === 0 ? 1 : distance / length);

/**
 * Volume keyframes (frames relative to the span start, strictly increasing) for one music cue:
 * fade in, fade out at the end, and a dip under the speech (spans also relative to the span start).
 */
export function duckedKeyframes(span: { frames: number; base: number }, speech: readonly SpeechSpan[], fps: number): [number, number][] {
  const { frames, base } = span;
  const duck = duckPoints(base, speech, fps);
  const [fadeIn, fadeOut] = fadeLengths(frames, fps);
  const fadeAt = (frame: number) => Math.max(0, Math.min(1, ramp(frame, fadeIn), ramp(frames - frame, fadeOut)));
  const breaks = [0, frames, fadeIn, frames - fadeOut, ...duck.map(([frame]) => frame)];
  const unique = [...new Set(breaks.filter((frame) => frame >= 0 && frame <= frames))].sort((left, right) => left - right);
  return unique.map((frame): [number, number] => [frame, round4(valueAt(duck, frame) * fadeAt(frame))]);
}
