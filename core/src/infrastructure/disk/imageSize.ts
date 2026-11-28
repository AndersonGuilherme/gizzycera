import { readFile } from 'node:fs/promises';
import { exifOrientation, turnsAQuarter } from './exifOrientation.ts';

export type ImageSize = Readonly<{ width: number; height: number }>;

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
// The JPEG start-of-frame markers (C0–CF), less DHT (C4), JPG (C8) and DAC (CC), which are not frames.
const NOT_FRAMES = new Set([0xc4, 0xc8, 0xcc]);
const isStartOfFrame = (code: number): boolean => code >= 0xc0 && code <= 0xcf && !NOT_FRAMES.has(code);

// IHDR, the first chunk, holds the width and the height right after its type.
function pngSize(bytes: Buffer): ImageSize | undefined {
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return undefined;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const APP1 = 0xe1;

// The size a photo is shown at: a phone photo stored sideways says so in its Exif orientation (browsers turn it upright).
function upright(size: ImageSize, orientation: number): ImageSize {
  return turnsAQuarter(orientation) ? { width: size.height, height: size.width } : size;
}

// The orientation an Exif segment (APP1) declares, or the one known so far.
function orientationAfter(segment: Readonly<{ bytes: Buffer; offset: number; end: number }>, known: number): number {
  const { bytes, offset, end } = segment;
  if (bytes[offset + 1] !== APP1) return known;
  return exifOrientation(bytes.subarray(offset + 4, end)) ?? known;
}

// Walks the segments (marker, then a length that counts itself) up to the frame header: height, then width. The Exif
// segment (APP1) on the way gives the orientation.
function jpegSegment(bytes: Buffer, offset: number, orientation = 1): ImageSize | undefined {
  if (offset + 9 > bytes.length || bytes[offset] !== 0xff) return undefined;
  const code = bytes[offset + 1];
  if (isStartOfFrame(code)) return upright({ width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) }, orientation);
  const end = offset + 2 + bytes.readUInt16BE(offset + 2);
  return jpegSegment(bytes, end, orientationAfter({ bytes, offset, end }, orientation));
}

const jpegSize = (bytes: Buffer): ImageSize | undefined => (bytes[0] === 0xff && bytes[1] === 0xd8 ? jpegSegment(bytes, 2) : undefined);

/** The image formats Gizzycera takes from an image service. */
export type ImageFormat = 'png' | 'jpeg' | 'webp';

const ascii = (bytes: Buffer, start: number, end: number) => bytes.subarray(start, end).toString('latin1');
// The signatures: PNG's 8 bytes, JPEG's start-of-image marker, and WebP's RIFF container naming WEBP.
const SIGNATURES: Readonly<Record<ImageFormat, (bytes: Buffer) => boolean>> = {
  png: (bytes) => bytes.length >= 8 && bytes.subarray(0, 8).equals(PNG_SIGNATURE),
  jpeg: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  webp: (bytes) => ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP',
};

/** The format the bytes start with (their magic bytes), whatever the name or the declared type says. */
export function imageFormatOf(data: Uint8Array): ImageFormat | undefined {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  return (Object.keys(SIGNATURES) as ImageFormat[]).find((format) => SIGNATURES[format](bytes));
}

// A folder where a file was expected is the person's mistake: a readable message, not a raw EISDIR.
function notAFile(path: string): (error: NodeJS.ErrnoException) => never {
  return (error) => {
    if (error.code === 'EISDIR') throw new Error(`${path} não é um arquivo`);
    throw error;
  };
}

/**
 * The size of a PNG or JPEG as it is shown, read from its header (a JPEG turned by its Exif orientation has width and
 * height swapped); `undefined` for another format (or a broken header).
 */
export async function imageSize(path: string): Promise<ImageSize | undefined> {
  const bytes = await readFile(path).catch(notAFile(path));
  return pngSize(bytes) ?? jpegSize(bytes);
}
