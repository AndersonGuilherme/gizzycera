import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { ffmpeg } from '../../src/infrastructure/qa/ffmpeg.ts';

const WIDTH = 64;
const HEIGHT = 36;

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

// A flat-colour PNG of WIDTH × HEIGHT.
function png([red, green, blue]: readonly [number, number, number]): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.from([0, ...Array.from({ length: WIDTH }, () => [red, green, blue]).flat()]);
  const pixels = deflateSync(Buffer.concat(Array.from({ length: HEIGHT }, () => row)));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', pixels), chunk('IEND', Buffer.alloc(0))]);
}

/** A small mp4 (or webm, by its extension) that swings between `dark` and `bright` `perSecond` times a second (0: always dark), for `seconds`. */
export async function strobeVideo(file: string, perSecond: number, colors: Readonly<{ seconds: number; bright: readonly [number, number, number]; dark: readonly [number, number, number] }>): Promise<void> {
  const folder = `${file}.frames`;
  await mkdir(folder, { recursive: true });
  const half = perSecond === 0 ? Number.POSITIVE_INFINITY : 30 / (2 * perSecond);
  const frames = Array.from({ length: 30 * colors.seconds }, (_empty, frame) => (Math.floor(frame / half) % 2 === 0 ? colors.dark : colors.bright));
  await Promise.all(frames.map((color, frame) => writeFile(join(folder, `${String(frame).padStart(4, '0')}.png`), png(color))));
  await ffmpeg(['-v', 'error', '-framerate', '30', '-i', join(folder, '%04d.png'), '-c:v', file.endsWith('.webm') ? 'libvpx-vp9' : 'libx264', '-pix_fmt', 'yuv420p', '-y', file]);
}
