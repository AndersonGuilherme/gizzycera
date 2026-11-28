const EXIF_HEADER = 'Exif\0\0';
const ORIENTATION_TAG = 0x0112;
const ENTRY_BYTES = 12;
// Orientations 5 to 8 turn the picture a quarter: what is shown upright is the stored picture on its side.
const QUARTER_TURNS = new Set([5, 6, 7, 8]);

type Reader = Readonly<{ short: (at: number) => number; long: (at: number) => number; length: number }>;

// The TIFF block says its byte order first: "II" (Intel, little-endian) or "MM" (Motorola, big-endian).
function readerOf(tiff: Buffer): Reader | undefined {
  const order = tiff.subarray(0, 2).toString('latin1');
  if (order === 'II') return { short: (at) => tiff.readUInt16LE(at), long: (at) => tiff.readUInt32LE(at), length: tiff.length };
  if (order === 'MM') return { short: (at) => tiff.readUInt16BE(at), long: (at) => tiff.readUInt32BE(at), length: tiff.length };
  return undefined;
}

// The first directory: a count, then 12-byte entries (tag, type, count, value); a SHORT value sits at the entry start + 8.
function orientationIn(reader: Reader): number | undefined {
  const directory = reader.long(4);
  if (directory + 2 > reader.length) return undefined;
  const entries = Array.from({ length: reader.short(directory) }, (_empty, index) => directory + 2 + index * ENTRY_BYTES);
  const entry = entries.filter((at) => at + ENTRY_BYTES <= reader.length).find((at) => reader.short(at) === ORIENTATION_TAG);
  return entry === undefined ? undefined : reader.short(entry + 8);
}

/** The orientation tag of a JPEG APP1 segment body (after its length), when it is an Exif segment that has one. */
export function exifOrientation(segment: Buffer): number | undefined {
  if (segment.length < EXIF_HEADER.length + 8 || segment.subarray(0, EXIF_HEADER.length).toString('latin1') !== EXIF_HEADER) return undefined;
  const reader = readerOf(segment.subarray(EXIF_HEADER.length));
  return reader && orientationIn(reader);
}

/** Whether a photo with this orientation is shown turned a quarter (width and height swap). */
export const turnsAQuarter = (orientation: number): boolean => QUARTER_TURNS.has(orientation);
