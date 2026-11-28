import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { imageSize } from '../../../src/infrastructure/disk/imageSize.ts';

type ByteOrder = 'II' | 'MM';

// An APP1 Exif segment whose first IFD holds only the orientation tag (0x0112, SHORT, one value).
function exif(orientation: number, order: ByteOrder): Buffer {
  const tiff = Buffer.alloc(8 + 2 + 12 + 4);
  const little = order === 'II';
  const short = (value: number, at: number) => (little ? tiff.writeUInt16LE(value, at) : tiff.writeUInt16BE(value, at));
  const long = (value: number, at: number) => (little ? tiff.writeUInt32LE(value, at) : tiff.writeUInt32BE(value, at));
  tiff.write(order, 0, 'latin1');
  short(42, 2);
  long(8, 4);
  short(1, 8);
  short(0x0112, 10);
  short(3, 12);
  long(1, 14);
  short(orientation, 18);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const header = Buffer.alloc(4);
  header.writeUInt16BE(0xffe1, 0);
  header.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([header, body]);
}

// SOI, the Exif segment, then a baseline SOF0 with the stored height before the stored width.
function photo(stored: { width: number; height: number }, app1: Buffer): Buffer {
  const sof = Buffer.alloc(11);
  sof.writeUInt16BE(0xffc0, 0);
  sof.writeUInt16BE(9, 2);
  sof[4] = 8;
  sof.writeUInt16BE(stored.height, 5);
  sof.writeUInt16BE(stored.width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, sof]);
}

const folders: string[] = [];
after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

async function sizeOf(bytes: Buffer) {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-exif-'));
  folders.push(folder);
  await writeFile(join(folder, 'photo.jpg'), bytes);
  return imageSize(join(folder, 'photo.jpg'));
}

const STORED = { width: 4032, height: 3024 };

test('a phone photo stored sideways (orientation 6 or 8) has the size it is shown upright: width and height swap', async () => {
  assert.deepEqual(await sizeOf(photo(STORED, exif(6, 'II'))), { width: 3024, height: 4032 });
  assert.deepEqual(await sizeOf(photo(STORED, exif(8, 'MM'))), { width: 3024, height: 4032 });
  assert.deepEqual(await sizeOf(photo(STORED, exif(5, 'MM'))), { width: 3024, height: 4032 });
  assert.deepEqual(await sizeOf(photo(STORED, exif(7, 'II'))), { width: 3024, height: 4032 });
});
test('an upright or upside-down photo (orientation 1, 2, 3, 4) keeps its stored size', async () => {
  for (const orientation of [1, 2, 3, 4]) assert.deepEqual(await sizeOf(photo(STORED, exif(orientation, 'II'))), STORED);
});
test('an Exif segment that is not about orientation, or is broken, leaves the stored size', async () => {
  const other = exif(6, 'II');
  other.writeUInt16LE(0x010f, 4 + 6 + 10);
  assert.deepEqual(await sizeOf(photo(STORED, other)), STORED);
  const broken = Buffer.from([0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00]);
  assert.deepEqual(await sizeOf(photo(STORED, broken)), STORED);
});
