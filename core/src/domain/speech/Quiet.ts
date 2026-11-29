// Which 10 ms frames of an audio are quiet: below 3% of the loudest frame's level (RMS).
import { Audio } from './Audio.ts';

const FRAME_SECONDS = 0.01;
const QUIET_SHARE = 0.03;

/** The frame length, in samples. */
export const frameLength = (audio: Audio): number => Math.round(FRAME_SECONDS * audio.rate());

/** One flag per whole frame: true when the frame is quiet. All frames are quiet in a silent audio. */
export function quietFrames(audio: Audio): boolean[] {
  const samples = audio.samples();
  const frame = frameLength(audio);
  const levels = Array.from({ length: Math.floor(samples.length / frame) }, (_value, index) => {
    const part = samples.subarray(index * frame, (index + 1) * frame);
    return Math.sqrt(part.reduce((sum, sample) => sum + sample * sample, 0) / frame);
  });
  const limit = Math.max(0, ...levels) * QUIET_SHARE;
  return levels.map((level) => level <= limit);
}
