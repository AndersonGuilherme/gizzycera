/**
 * Dev tool (not shipped): lists the FreePD mirror and downloads chosen files to a scratch folder.
 *
 *   node scripts/music/fetchFreePd.ts list comedy chill
 *   node scripts/music/fetchFreePd.ts get <scratchDir> comedy/Some%20Track.mp3 chill/Other.mp3
 *
 * Downloaded files are untrusted data: this only writes bytes, it never opens or runs them.
 */
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const MIRROR = 'https://a.ocv.me/pub/stuff/music/freepd/';

type Listing = { files: { href: string; sz: number }[]; dirs: { href: string }[] };

async function listFolder(folder: string): Promise<Listing> {
  const response = await fetch(`${MIRROR}${folder}/?ls`);
  if (!response.ok) throw new Error(`listing ${folder}: HTTP ${response.status}`);
  return (await response.json()) as Listing;
}

async function printFolder(folder: string): Promise<void> {
  const listing = await listFolder(folder);
  for (const file of listing.files) {
    const kib = Math.round(file.sz / 1024);
    console.log(`${String(kib).padStart(8)}K  ${folder}/${file.href}`);
  }
  for (const dir of listing.dirs) console.log(`     DIR  ${folder}/${dir.href}`);
}

async function printFolders(folders: readonly string[]): Promise<void> {
  for (const folder of folders) await printFolder(folder);
}

async function download(scratchDir: string, path: string): Promise<void> {
  const response = await fetch(`${MIRROR}${path}`);
  if (!response.ok || !response.body) throw new Error(`download ${path}: HTTP ${response.status}`);
  const target = join(scratchDir, decodeURIComponent(basename(path)));
  await pipeline(Readable.fromWeb(response.body as never), createWriteStream(target));
  console.log(`saved ${target}`);
}

async function downloadAll(scratchDir: string, paths: readonly string[]): Promise<void> {
  await mkdir(scratchDir, { recursive: true });
  for (const path of paths) await download(scratchDir, path);
}

async function main(argv: readonly string[]): Promise<void> {
  const [command, ...rest] = argv;
  if (command === 'list') return printFolders(rest);
  if (command === 'get' && rest.length > 1) return downloadAll(rest[0], rest.slice(1));
  throw new Error('usage: fetchFreePd.ts list <folder...> | get <scratchDir> <folder/file...>');
}

await main(process.argv.slice(2));
