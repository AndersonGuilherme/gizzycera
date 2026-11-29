/**
 * Dev tool (not shipped): turns one source file into a pack track.
 * Trims leading/trailing silence, normalises loudness by RMS to -20 dBFS (in node, from decoded PCM),
 * encodes Opus 64 kb/s stereo in Ogg and prints { seconds, sha256, ... }.
 *
 *   node scripts/music/encodeTrack.ts <input> <output.ogg> [<manifest.json> <id>]
 *
 * With a manifest and id, the entry with that id gets the new `seconds` and `sha256`.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RATE = 48000;
const CHANNELS = 2;
const TARGET_RMS_DB = -20;
const PEAK_CEILING = 10 ** (-1 / 20);
const SILENCE = 10 ** (-60 / 20);
const WINDOW_SECONDS = 0.4;
const COMPOSITOR = fileURLToPath(new URL('../../node_modules/@remotion/compositor-linux-x64-gnu/', import.meta.url));

function ffmpeg(args: readonly string[], input?: Buffer): Buffer {
  const result = spawnSync(`${COMPOSITOR}ffmpeg`, ['-hide_banner', '-loglevel', 'error', ...args], {
    input,
    maxBuffer: 1 << 30,
    env: { ...process.env, LD_LIBRARY_PATH: COMPOSITOR },
  });
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${result.stderr.toString()}`);
  return result.stdout;
}

function decode(input: string): Float32Array {
  const wav = ffmpeg(['-i', input, '-vn', '-ac', String(CHANNELS), '-ar', String(RATE), '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1']);
  const start = wav.indexOf('data') + 8;
  const pcm = new Int16Array(wav.buffer.slice(wav.byteOffset + start, wav.byteOffset + wav.length - ((wav.length - start) % 2)));
  return Float32Array.from(pcm, (value) => value / 32768);
}

function trimSilence(samples: Float32Array): Float32Array {
  const loud = (value: number) => Math.abs(value) > SILENCE;
  const first = samples.findIndex(loud);
  const last = samples.length - 1 - samples.slice().reverse().findIndex(loud);
  if (first < 0) throw new Error('track is silent');
  return samples.subarray(first - (first % CHANNELS), last + CHANNELS - (last % CHANNELS));
}

function rms(samples: Float32Array): number {
  let sum = 0;
  for (const value of samples) sum += value * value;
  return Math.sqrt(sum / samples.length);
}

function peak(samples: Float32Array): number {
  let max = 0;
  for (const value of samples) max = Math.max(max, Math.abs(value));
  return max;
}

/** Loudest 0.4 s window: how far a sudden hit rises above the track's average. */
function loudestWindow(samples: Float32Array): number {
  const size = Math.round(RATE * WINDOW_SECONDS) * CHANNELS;
  let max = 0;
  for (let at = 0; at + size <= samples.length; at += size) max = Math.max(max, rms(samples.subarray(at, at + size)));
  return max;
}

const decibels = (ratio: number) => Math.round(20 * Math.log10(ratio) * 10) / 10;

function wavOf(samples: Float32Array, gain: number): Buffer {
  const pcm = Int16Array.from(samples, (value) => Math.max(-32768, Math.min(32767, Math.round(value * gain * 32767))));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.byteLength, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(CHANNELS, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * CHANNELS * 2, 28);
  header.writeUInt16LE(CHANNELS * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.byteLength, 40);
  return Buffer.concat([header, Buffer.from(pcm.buffer)]);
}

function analyse(samples: Float32Array) {
  const level = rms(samples);
  const top = peak(samples);
  const gain = Math.min(10 ** (TARGET_RMS_DB / 20) / level, PEAK_CEILING / top);
  return { level, top, gain, burst: loudestWindow(samples) / level };
}

function encode(input: string, output: string) {
  const samples = trimSilence(decode(input));
  const stats = analyse(samples);
  ffmpeg(['-y', '-f', 'wav', '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', '64k', '-ac', '2', output], wavOf(samples, stats.gain));
  return {
    seconds: Math.round((samples.length / CHANNELS / RATE) * 100) / 100,
    sha256: createHash('sha256').update(readFileSync(output)).digest('hex'),
    sourceRmsDb: decibels(stats.level),
    gainDb: decibels(stats.gain),
    finalRmsDb: decibels(stats.level * stats.gain),
    burstDb: decibels(stats.burst),
  };
}

function updateManifest(manifestPath: string, id: string, result: { seconds: number; sha256: string }): void {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { tracks: { id: string }[] };
  const track = manifest.tracks.find((entry) => entry.id === id);
  if (!track) throw new Error(`no manifest entry with id ${id}`);
  Object.assign(track, { seconds: result.seconds, sha256: result.sha256 });
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

function main(argv: readonly string[]): void {
  const [input, output, manifestPath, id] = argv;
  if (!input || !output) throw new Error('usage: encodeTrack.ts <input> <output.ogg> [<manifest.json> <id>]');
  const result = encode(input, output);
  if (manifestPath && id) updateManifest(manifestPath, id, result);
  console.log(JSON.stringify({ output, ...result }));
}

main(process.argv.slice(2));
