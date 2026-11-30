import { interpolate } from 'remotion';
import type { MusicCue } from '../../domain/video/SoundTrack.ts';

/** The music volume at a frame of its cue: a straight line between keyframes, held before the first and after the last. */
export function musicVolumeAt(keyframes: MusicCue['keyframes'], frame: number): number {
  if (keyframes.length < 2) return keyframes[0]?.[1] ?? 0;
  const frames = keyframes.map(([at]) => at);
  const volumes = keyframes.map(([, volume]) => volume);
  return interpolate(frame, frames, volumes, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}
