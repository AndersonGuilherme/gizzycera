import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import type { CatalogIndexEntry, CatalogStore } from '../../application/ports/Catalog.ts';

// The folders of the files the entries point at: the thumbnails and the audio previews.
const MEDIA_FOLDERS = ['thumbs', 'audio'];
// A file URL carries this many hex digits of its content's SHA-256 (as the site's styles.css?v= does).
const VERSION_DIGITS = 10;

async function filesUnder(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
}

const mediaOf = (entry: CatalogIndexEntry) => ('thumb' in entry ? { key: 'thumb', path: entry.thumb } : { key: 'audio', path: entry.audio });

async function versioned(folder: string, entry: CatalogIndexEntry): Promise<CatalogIndexEntry> {
  const { key, path } = mediaOf(entry);
  const digest = createHash('sha256').update(await readFile(join(folder, path))).digest('hex');
  return { ...entry, [key]: `${path}?v=${digest.slice(0, VERSION_DIGITS)}` };
}

async function removeUnlisted(folder: string, index: readonly CatalogIndexEntry[]): Promise<void> {
  const listed = new Set(index.map((entry) => mediaOf(entry).path));
  const files = (await Promise.all(MEDIA_FOLDERS.map((media) => filesUnder(join(folder, media))))).flat();
  const stale = files.filter((path) => !listed.has(relative(folder, path).split(sep).join('/')));
  await Promise.all(stale.map((path) => rm(path)));
}

/**
 * `catalog.json` (two-space JSON, a final newline) in the catalog folder, each thumbnail and preview URL versioned by
 * its content so the site can cache them for long; the files nothing lists any more go away.
 */
export class DiskCatalogStore implements CatalogStore {
  async save(folder: string, index: readonly CatalogIndexEntry[]): Promise<void> {
    await mkdir(folder, { recursive: true });
    const entries = await Promise.all(index.map((entry) => versioned(folder, entry)));
    await writeFile(join(folder, 'catalog.json'), `${JSON.stringify(entries, null, 2)}\n`, 'utf8');
    await removeUnlisted(folder, index);
  }
}
