import type { Audience } from '../project/Audience.ts';
import { duckedKeyframes } from './Ducking.ts';
import { BASE_VOLUME, VOLUME_FACTOR_RANGE, type MusicChange, type MusicChoice, type SpeechSpan } from './MusicSettings.ts';

/**
 * A stretch of the bed in timeline frames (frame 0 is the first word, after the video's still lead-in, so the fade in
 * starts there); `keyframes` ([frame, volume]) count from `from`.
 */
export type MusicCueJson = { file: string; from: number; duration: number; keyframes: [number, number][] };

type PlanInput = Readonly<{
  changes: readonly MusicChange[];
  speech: readonly SpeechSpan[];
  /** Where the bed ends: the end of the video (its still tail included), in timeline frames. */
  totalFrames: number;
  fps: number;
  audience?: Audience;
  resolve: (choice: Exclude<MusicChoice, false>) => string | undefined;
}>;

const clamp = (value: number) => Math.min(VOLUME_FACTOR_RANGE.max, Math.max(VOLUME_FACTOR_RANGE.min, value));

/** With an audience the default track plays from the start unless the script changes it at frame 0. */
function withDefault(changes: readonly MusicChange[], audience: Audience | undefined): MusicChange[] {
  const sorted = [...changes].sort((left, right) => left.frame - right.frame);
  const startsLate = sorted.length === 0 || sorted[0]!.frame > 0;
  return audience && startsLate ? [{ frame: 0, choice: {} }, ...sorted] : sorted;
}

function localSpeech(speech: readonly SpeechSpan[], from: number, to: number): SpeechSpan[] {
  return speech.filter((span) => span.to > from && span.from < to).map((span) => ({ from: span.from - from, to: span.to - from }));
}

function cueOf(input: PlanInput, choice: Exclude<MusicChoice, false>, range: { from: number; to: number }): MusicCueJson[] {
  const file = input.resolve(choice);
  if (!file || range.to <= range.from) return [];
  const base = BASE_VOLUME[input.audience ?? 'general'] * clamp(choice.volume ?? 1);
  const frames = range.to - range.from;
  return [{ file, from: range.from, duration: frames, keyframes: duckedKeyframes({ frames, base }, localSpeech(input.speech, range.from, range.to), input.fps) }];
}

function cueFor(input: PlanInput, changes: readonly MusicChange[], index: number): MusicCueJson[] {
  const { frame, choice } = changes[index]!;
  const to = Math.min(input.totalFrames, changes[index + 1]?.frame ?? input.totalFrames);
  return choice ? cueOf(input, choice, { from: Math.max(0, frame), to }) : [];
}

/** The music cues of a video: one per stretch between changes, each with fades and a dip under the speech. */
export function musicCues(input: PlanInput): MusicCueJson[] {
  const changes = withDefault(input.changes, input.audience);
  return changes.flatMap((_change, index) => cueFor(input, changes, index));
}
