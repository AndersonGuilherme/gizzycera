import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { AudioPreviewer, PreviewJob } from '../../application/ports/Catalog.ts';
import { ffmpeg } from '../qa/ffmpeg.ts';

// Small enough for a web page: mono mp3 at 64 kb/s. A cut preview fades out over its last 1.5 s instead of stopping dead.
const BITRATE = '64k';
const FADE_OUT_IN_SECONDS = 1.5;

function cutArguments(seconds: number | undefined): string[] {
  if (seconds === undefined) return [];
  const fadeFrom = seconds - FADE_OUT_IN_SECONDS;
  return ['-t', String(seconds), '-af', `volume='if(gt(t,${fadeFrom}),(${seconds}-t)/${FADE_OUT_IN_SECONDS},1)':eval=frame`];
}

// Bit-exact and without metadata, so an unchanged source gives the same bytes (and the same versioned URL) every run.
async function previewOne({ item, path }: PreviewJob, folder: string): Promise<void> {
  const output = join(folder, path);
  await mkdir(dirname(output), { recursive: true });
  await ffmpeg(['-y', '-v', 'error', '-i', item.listen.file, ...cutArguments(item.listen.seconds), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', BITRATE,
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-id3v2_version', '0', output]);
}

/** The catalog's audio previews, made with Remotion's own ffmpeg, one after another (the progress lines keep their order). */
export class FfmpegAudioPreviewer implements AudioPreviewer {
  async render(jobs: readonly PreviewJob[], folder: string, onDone?: (job: PreviewJob) => void): Promise<void> {
    for (const job of jobs) {
      await previewOne(job, folder);
      onDone?.(job);
    }
  }
}
