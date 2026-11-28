import { resolve } from 'node:path';
import type { Grid } from '../../domain/safety/FlashScan.ts';
import { ffmpeg, ffprobe } from './ffmpeg.ts';

/** The frames of a video sampled small: each frame is `grid.columns × grid.rows` RGB cells (0–255), row by row. */
export type VideoGrid = Readonly<{ frames: readonly Uint8Array[]; grid: Grid; fps: number }>;

// The long side of the grid: a cell is about 30 pixels of a 1080p frame, small enough for a quarter of a 10° field.
const LONG_SIDE = 64;

function gridOf(width: number, height: number): Grid {
  const ratio = width / height;
  if (ratio >= 1) return { columns: LONG_SIDE, rows: Math.max(1, Math.round(LONG_SIDE / ratio)) };
  return { columns: Math.max(1, Math.round(LONG_SIDE * ratio)), rows: LONG_SIDE };
}

async function probe(file: string): Promise<Readonly<{ grid: Grid; fps: number }>> {
  const answer = await ffprobe(['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', file]);
  const [width = '0', height = '0', rate = '30/1'] = answer.trim().split(',');
  const [frames = 30, seconds = 1] = rate.split('/').map(Number);
  return { grid: gridOf(Number(width), Number(height)), fps: Math.round(frames / seconds) };
}

/** Decodes a video with Remotion's ffmpeg, each frame averaged down to the grid (the area filter keeps each cell's mean). */
export async function readVideoGrid(path: string): Promise<VideoGrid> {
  const file = resolve(path);
  const { grid, fps } = await probe(file);
  const scale = `scale=${grid.columns}:${grid.rows}:flags=area`;
  const raw = await ffmpeg(['-v', 'error', '-i', file, '-an', '-vf', scale, '-pix_fmt', 'rgb24', '-c:v', 'rawvideo', '-f', 'image2pipe', 'pipe:1']);
  const size = grid.columns * grid.rows * 3;
  const frames = Array.from({ length: Math.floor(raw.length / size) }, (_empty, index) => raw.subarray(index * size, (index + 1) * size));
  return { frames, grid, fps };
}
