import { Fps } from '../values/Time.ts';
import { duckedKeyframes } from './Ducking.ts';
import type { MusicCueJson } from './MusicPlan.ts';
import type { SpeechSpan } from './MusicSettings.ts';

/** `from`/`to`: the part in the full timeline's frames; `end`: where the cut's bed stops, in the cut's frames (its timeline plus the outro tail). */
export type RecutRange = Readonly<{ from: number; to: number; end: number }>;

const endOf = (cue: MusicCueJson): number => cue.from + cue.duration;
const overlaps = (cue: MusicCueJson, { from, to }: RecutRange): boolean => cue.from < to && endOf(cue) > from;
const loudest = (cue: MusicCueJson): number => Math.max(0, ...cue.keyframes.map(([, volume]) => volume));

function relativeTo(speech: readonly SpeechSpan[], from: number, to: number): SpeechSpan[] {
  return speech.filter((span) => span.to > from && span.from < to).map((span) => ({ from: span.from - from, to: span.to - from }));
}

// The cue clipped to the part and rebased; a cue still playing at the part's end goes on to the end of the cut.
function recut(cue: MusicCueJson, range: RecutRange, speech: readonly SpeechSpan[]): MusicCueJson {
  const from = Math.max(cue.from, range.from) - range.from;
  const to = endOf(cue) >= range.to ? range.end : endOf(cue) - range.from;
  const frames = to - from;
  const keyframes = duckedKeyframes({ frames, base: loudest(cue) }, relativeTo(speech, from, to), Fps.DEFAULT.value());
  return { file: cue.file, from, duration: frames, keyframes };
}

/**
 * The bed of a part cut: each cue over the part plays its file again from its (clipped) start, with its fade in and
 * fade out and the dips under the cut's own speech (`speech` in the cut's frames). No music in, no music out.
 */
export function recutMusic(cues: readonly MusicCueJson[] | undefined, range: RecutRange, speech: readonly SpeechSpan[]): MusicCueJson[] | undefined {
  if (cues === undefined) return undefined;
  return cues.filter((cue) => overlaps(cue, range)).map((cue) => recut(cue, range, speech));
}
